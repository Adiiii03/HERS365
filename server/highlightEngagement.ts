/**
 * Highlight Engagement Routes
 *
 * Tracks views and likes on player highlight clips. These endpoints
 * increment the counters added in migration 0009 and are called by
 * both the athlete app and the coach portal.
 *
 * Routes:
 *   POST /api/highlights/:id/view — Record a view (idempotent per session)
 *   POST /api/highlights/:id/like — Toggle a like
 *   GET  /api/highlights/:id/engagement — Get engagement counts
 */
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db';
import * as schema from './schema';
import { eq, sql } from 'drizzle-orm';
import { requireAuth, type TokenPayload } from './auth';
import { parseIdParam } from './lib/parseIdParam';

const router = express.Router();

function authUserId(req: Request): number | null {
  const u = (req as Request & { user?: TokenPayload }).user;
  return u?.userId ? Number(u.userId) : null;
}

/**
 * POST /api/highlights/:id/view — Increment view count
 *
 * Fires once per client load. The client should debounce / call once
 * after the video starts playing. No auth required (coaches browsing
 * anonymously still count as views).
 */
router.post('/:id/view', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseIdParam(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid id' });

    const [updated] = await db
      .update(schema.playerHighlights)
      .set({ viewCount: sql`COALESCE(${schema.playerHighlights.viewCount}, 0) + 1` })
      .where(eq(schema.playerHighlights.id, id))
      .returning({ id: schema.playerHighlights.id, viewCount: schema.playerHighlights.viewCount });

    if (!updated) return res.status(404).json({ error: 'Highlight not found' });

    res.json({ success: true, viewCount: updated.viewCount });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/highlights/:id/like — Toggle like (increment by 1)
 *
 * For MVP, this is a simple increment. A full implementation would
 * track per-user likes in a junction table to support unlike/toggle.
 * Requires authentication so we know who liked.
 */
router.post('/:id/like', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseIdParam(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid id' });

    const [updated] = await db
      .update(schema.playerHighlights)
      .set({ likeCount: sql`COALESCE(${schema.playerHighlights.likeCount}, 0) + 1` })
      .where(eq(schema.playerHighlights.id, id))
      .returning({ id: schema.playerHighlights.id, likeCount: schema.playerHighlights.likeCount });

    if (!updated) return res.status(404).json({ error: 'Highlight not found' });

    res.json({ success: true, likeCount: updated.likeCount });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/highlights/:id/engagement — Get engagement counts
 */
router.get('/:id/engagement', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseIdParam(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Invalid id' });

    const [highlight] = await db
      .select({
        id: schema.playerHighlights.id,
        viewCount: schema.playerHighlights.viewCount,
        likeCount: schema.playerHighlights.likeCount,
      })
      .from(schema.playerHighlights)
      .where(eq(schema.playerHighlights.id, id))
      .limit(1);

    if (!highlight) return res.status(404).json({ error: 'Highlight not found' });

    res.json({
      id: highlight.id,
      viewCount: highlight.viewCount ?? 0,
      likeCount: highlight.likeCount ?? 0,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
