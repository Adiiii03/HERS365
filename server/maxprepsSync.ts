/**
 * MaxPreps Data Sync Automation
 *
 * Scheduled job + admin API for pulling girls flag football game stats
 * from MaxPreps into `game_stats` and updating `athlete_rankings` verification
 * metadata. Runs on a configurable timer (default 12h) and can be triggered
 * on demand via POST /api/admin/maxpreps/sync.
 */
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from './db';
import * as schema from './schema';
import { requireAdmin } from './auth';
import * as mp from './maxpreps';

export interface MaxPrepsSyncSummary {
  ranAt: string;
  season: string;
  scanned: number;
  matched: number;
  updated: number;
  skipped: number;
  errors: number;
  inProgress: boolean;
}

const DEFAULT_SYNC_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours
let schedulerTimer: NodeJS.Timeout | null = null;
let syncRunning = false;
let lastSummary: MaxPrepsSyncSummary | null = null;

function schoolMatches(playerSchool: string | null, mpSchool: string | undefined): boolean {
  if (!playerSchool || !mpSchool) return true;
  const a = playerSchool.toLowerCase().replace(/\b(high school|hs)\b/g, '').trim();
  const b = mpSchool.toLowerCase().replace(/\b(high school|hs)\b/g, '').trim();
  if (!a || !b) return true;
  return b.includes(a) || a.includes(b);
}

/**
 * Run one MaxPreps sync pass across platform athletes.
 */
export async function runMaxPrepsSync(opts?: {
  season?: string;
  limit?: number;
}): Promise<MaxPrepsSyncSummary> {
  if (syncRunning && lastSummary) {
    return { ...lastSummary, inProgress: true };
  }

  syncRunning = true;
  const season = opts?.season || String(new Date().getFullYear());
  const maxPlayers = Math.min(Math.max(opts?.limit ?? 100, 1), 500);

  let scanned = 0;
  let matched = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  try {
    const candidates = await db
      .select({
        id: schema.players.id,
        name: schema.players.name,
        school: schema.players.school,
        state: schema.players.state,
      })
      .from(schema.players)
      .orderBy(desc(schema.players.id))
      .limit(maxPlayers);

    for (const player of candidates) {
      if (!player.name) {
        skipped++;
        continue;
      }
      scanned++;

      try {
        const results = await mp.searchMaxPrepsPlayer(player.name, player.state ?? undefined);
        const filtered = results.filter((r) => schoolMatches(player.school, r.schoolName));

        if (filtered.length !== 1) {
          skipped++;
          continue;
        }

        const mpMatch = filtered[0];
        let stats = mpMatch.stats ?? {};
        if (mpMatch.maxprepsId) {
          const detailed = await mp.fetchPlayerStats(mpMatch.maxprepsId);
          if (detailed) {
            stats = { ...stats, ...detailed };
          }
        }

        matched++;
        const now = new Date();

        const [existingGameStat] = await db
          .select({ id: schema.gameStats.id })
          .from(schema.gameStats)
          .where(eq(schema.gameStats.playerId, player.id))
          .orderBy(desc(schema.gameStats.id))
          .limit(1);

        const statValues = {
          passingAttempts: stats.passingAttempts ?? null,
          passingCompletions: stats.passingCompletions ?? null,
          passingYards: stats.passingYards ?? null,
          passingTds: stats.passingTouchdowns ?? null,
          interceptionsThrown: stats.passingInterceptions ?? null,
          rushingAttempts: stats.rushingAttempts ?? null,
          rushingYards: stats.rushingYards ?? null,
          rushingTds: stats.rushingTouchdowns ?? null,
          receptions: stats.receptions ?? null,
          receivingYards: stats.receivingYards ?? null,
          receivingTds: stats.receivingTouchdowns ?? null,
          flagPulls: stats.flagPulls ?? null,
          interceptionsCaught: stats.interceptions ?? null,
        };

        if (existingGameStat) {
          await db
            .update(schema.gameStats)
            .set(statValues)
            .where(eq(schema.gameStats.id, existingGameStat.id));
        } else {
          await db.insert(schema.gameStats).values({
            playerId: player.id,
            ...statValues,
          });
        }

        await db
          .update(schema.athleteRankings)
          .set({
            maxPrepsVerified: true,
            maxPrepsLastUpdate: now.toISOString(),
          })
          .where(eq(schema.athleteRankings.playerId, player.id));

        updated++;
      } catch (err) {
        errors++;
        console.error(`[maxprepsSync] player ${player.id} failed:`, err);
      }
    }
  } finally {
    syncRunning = false;
  }

  lastSummary = {
    ranAt: new Date().toISOString(),
    season,
    scanned,
    matched,
    updated,
    skipped,
    errors,
    inProgress: false,
  };
  return lastSummary;
}

/**
 * Start the recurring background MaxPreps sync scheduler.
 * Skipped automatically in test environments.
 */
export function startMaxPrepsScheduler(): void {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return;
  if (process.env.MAXPREPS_SYNC_ENABLED === 'false') return;
  if (schedulerTimer) return;

  const rawInterval = Number(process.env.MAXPREPS_SYNC_INTERVAL_MS);
  const intervalMs = Number.isFinite(rawInterval) && rawInterval >= 60_000
    ? rawInterval
    : DEFAULT_SYNC_INTERVAL_MS;

  // Warm-up delay so startup and DB migrations settle first.
  const initialDelay = setTimeout(() => {
    runMaxPrepsSync().catch((err) => console.error('[maxprepsSync] scheduled run failed:', err));
    schedulerTimer = setInterval(() => {
      runMaxPrepsSync().catch((err) => console.error('[maxprepsSync] scheduled run failed:', err));
    }, intervalMs);
    schedulerTimer.unref?.();
  }, 60_000);
  initialDelay.unref?.();
}

export const adminMaxPrepsRouter = express.Router();

adminMaxPrepsRouter.get('/sync/status', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    inProgress: syncRunning,
    lastSync: lastSummary,
  });
});

adminMaxPrepsRouter.post('/sync', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const season = typeof req.body?.season === 'string' ? req.body.season : undefined;
    const rawLimit = Number(req.body?.limit);
    const limit = Number.isFinite(rawLimit) ? rawLimit : undefined;
    const summary = await runMaxPrepsSync({ season, limit });
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});
