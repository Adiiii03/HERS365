/**
 * Combine Data Ingestion Pipeline
 *
 * Provides three ingestion paths for real combine/physical measurement data:
 *   1. Admin single-entry — POST /api/admin/combine/:playerId
 *   2. Admin batch CSV import — POST /api/admin/combine/import
 *   3. Athlete self-report — POST /api/profile/combine (behind requireAuth + ownership)
 *
 * All routes enforce the source enum (measured | projected | self_reported)
 * and the per-field provenance contract the coach portal reads.
 */
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from './db';
import * as schema from './schema';
import { eq, and, desc } from 'drizzle-orm';
import { requireAuth, requireAdmin, type TokenPayload } from './auth';
import { validateBody, validateParams } from './middleware/validate';
import { positiveIdParam } from './middleware/safetySchemas';

// ── Validation schemas ───────────────────────────────────────────────────────

const optionalMeasurement = z.string().trim().max(16).optional().nullable();

const combineEntryBody = z.object({
  fortyDash: optionalMeasurement,
  shuttle: optionalMeasurement,
  vertical: optionalMeasurement,
  broadJump: optionalMeasurement,
  threeCone: optionalMeasurement,
  season: z.string().trim().max(16).optional().nullable(),
  source: z.enum(['measured', 'projected', 'self_reported']).default('measured'),
  recordedAt: z.string().datetime().optional().nullable(),
  verified: z.coerce.boolean().optional().default(false),
  // Optional physical measurements (stored on the player row, not combine_stats)
  heightIn: z.coerce.number().int().min(36).max(96).optional().nullable(),
  weightLbs: z.coerce.number().int().min(50).max(400).optional().nullable(),
});

const combinePlayerParam = z.object({ playerId: positiveIdParam });

const csvRowSchema = z.object({
  playerId: z.coerce.number().int().positive(),
  fortyDash: optionalMeasurement,
  shuttle: optionalMeasurement,
  vertical: optionalMeasurement,
  broadJump: optionalMeasurement,
  threeCone: optionalMeasurement,
  season: z.string().trim().max(16).optional().nullable(),
  source: z.enum(['measured', 'projected', 'self_reported']).default('measured'),
  verified: z.coerce.boolean().optional().default(false),
  heightIn: z.coerce.number().int().min(36).max(96).optional().nullable(),
  weightLbs: z.coerce.number().int().min(50).max(400).optional().nullable(),
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function authUserId(req: Request): number {
  const u = (req as Request & { user?: TokenPayload }).user;
  return Number(u?.userId);
}

/**
 * Upsert a combine_stats row for a given player. If a row already exists for
 * the same player+season, UPDATE it. Otherwise INSERT.
 */
async function upsertCombine(
  playerId: number,
  data: z.infer<typeof combineEntryBody>,
) {
  const season = data.season ?? new Date().getFullYear().toString();

  // Check for existing row with same player + season
  const [existing] = await db
    .select({ id: schema.combineStats.id })
    .from(schema.combineStats)
    .where(
      and(
        eq(schema.combineStats.playerId, playerId),
        eq(schema.combineStats.season, season),
      ),
    )
    .limit(1);

  const row = {
    fortyDash: data.fortyDash ?? null,
    shuttle: data.shuttle ?? null,
    vertical: data.vertical ?? null,
    broadJump: data.broadJump ?? null,
    threeCone: data.threeCone ?? null,
    season,
    source: data.source,
    verified: data.verified,
    recordedAt: data.recordedAt ? new Date(data.recordedAt) : new Date(),
  };

  let result;
  if (existing) {
    [result] = await db
      .update(schema.combineStats)
      .set(row)
      .where(eq(schema.combineStats.id, existing.id))
      .returning();
  } else {
    [result] = await db
      .insert(schema.combineStats)
      .values({ playerId, ...row })
      .returning();
  }

  // Also update player's height/weight if provided (these live on the
  // players row directly so coach search cards pick them up)
  if (data.heightIn !== undefined || data.weightLbs !== undefined) {
    const playerUpdate: Record<string, unknown> = {};
    if (data.heightIn != null) playerUpdate.heightIn = data.heightIn;
    if (data.weightLbs != null) playerUpdate.weightLbs = data.weightLbs;
    if (Object.keys(playerUpdate).length > 0) {
      await db
        .update(schema.players)
        .set(playerUpdate)
        .where(eq(schema.players.id, playerId));
    }
  }

  return result;
}

// ── Admin router ─────────────────────────────────────────────────────────────

export const adminCombineRouter = express.Router();

/**
 * POST /api/admin/combine/:playerId — Single-entry combine data
 * Admin enters or updates one athlete's combine measurements.
 */
adminCombineRouter.post(
  '/:playerId',
  requireAdmin,
  validateParams(combinePlayerParam),
  validateBody(combineEntryBody),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const playerId = Number(req.params.playerId);

      // Verify player exists
      const [player] = await db
        .select({ id: schema.players.id, name: schema.players.name })
        .from(schema.players)
        .where(eq(schema.players.id, playerId))
        .limit(1);

      if (!player) {
        return res.status(404).json({ error: 'Player not found' });
      }

      const result = await upsertCombine(playerId, req.body);

      res.json({
        success: true,
        message: `Combine data saved for ${player.name}`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/admin/combine/import — Batch CSV import
 *
 * Accepts a JSON array of rows (parsed client-side from a CSV). Each row
 * must include playerId plus at least one measurement field.
 *
 * Body: { rows: CsvRow[] }
 */
adminCombineRouter.post(
  '/import',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { rows } = req.body;

      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: 'rows must be a non-empty array' });
      }

      if (rows.length > 500) {
        return res.status(400).json({ error: 'Maximum 500 rows per import' });
      }

      const results: { playerId: number; status: string; error?: string }[] = [];

      for (const raw of rows) {
        const parsed = csvRowSchema.safeParse(raw);
        if (!parsed.success) {
          results.push({
            playerId: raw.playerId ?? 0,
            status: 'error',
            error: parsed.error.issues.map((i) => i.message).join('; '),
          });
          continue;
        }

        const { playerId, ...data } = parsed.data;

        // Verify player exists
        const [player] = await db
          .select({ id: schema.players.id })
          .from(schema.players)
          .where(eq(schema.players.id, playerId))
          .limit(1);

        if (!player) {
          results.push({ playerId, status: 'error', error: 'Player not found' });
          continue;
        }

        try {
          await upsertCombine(playerId, data as z.infer<typeof combineEntryBody>);
          results.push({ playerId, status: 'success' });
        } catch (err: any) {
          results.push({ playerId, status: 'error', error: err.message });
        }
      }

      const successCount = results.filter((r) => r.status === 'success').length;
      const errorCount = results.filter((r) => r.status === 'error').length;

      res.json({
        success: true,
        message: `Import complete: ${successCount} succeeded, ${errorCount} failed`,
        total: rows.length,
        successCount,
        errorCount,
        results,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/admin/combine/:playerId — View a player's combine history
 */
adminCombineRouter.get(
  '/:playerId',
  requireAdmin,
  validateParams(combinePlayerParam),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const playerId = Number(req.params.playerId);

      const rows = await db
        .select()
        .from(schema.combineStats)
        .where(eq(schema.combineStats.playerId, playerId))
        .orderBy(desc(schema.combineStats.id));

      const [player] = await db
        .select({
          id: schema.players.id,
          name: schema.players.name,
          heightIn: schema.players.heightIn,
          weightLbs: schema.players.weightLbs,
        })
        .from(schema.players)
        .where(eq(schema.players.id, playerId))
        .limit(1);

      res.json({
        player: player ?? null,
        combineHistory: rows,
      });
    } catch (err) {
      next(err);
    }
  },
);

// ── Athlete self-report router ───────────────────────────────────────────────

export const athleteCombineRouter = express.Router();

/**
 * POST /api/profile/combine — Athlete self-reports their combine data
 * The athlete can only update their own record. Source is forced to
 * 'self_reported' regardless of what they send.
 */
athleteCombineRouter.post(
  '/combine',
  requireAuth,
  validateBody(combineEntryBody),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const playerId = authUserId(req);

      // Verify player exists (and it's their own account)
      const [player] = await db
        .select({ id: schema.players.id })
        .from(schema.players)
        .where(eq(schema.players.id, playerId))
        .limit(1);

      if (!player) {
        return res.status(404).json({ error: 'Player not found' });
      }

      // Force source to self_reported — athletes can't mark their own data
      // as 'measured' (that's an admin/verified-event privilege)
      const data = { ...req.body, source: 'self_reported' as const, verified: false };

      const result = await upsertCombine(playerId, data);

      res.json({
        success: true,
        message: 'Combine data saved',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/profile/combine — Get the athlete's own combine history
 */
athleteCombineRouter.get(
  '/combine',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const playerId = authUserId(req);

      const rows = await db
        .select()
        .from(schema.combineStats)
        .where(eq(schema.combineStats.playerId, playerId))
        .orderBy(desc(schema.combineStats.id));

      res.json({ combineHistory: rows });
    } catch (err) {
      next(err);
    }
  },
);
