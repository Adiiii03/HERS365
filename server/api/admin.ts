import express from 'express';
import { sql, eq, desc } from 'drizzle-orm';
import { db } from '../db';
import * as schema from '../schema';
import { requireAdmin } from '../auth';
import { auditPiiAccess } from '../middleware/auditPiiAccess';

const router = express.Router();

// PRD-C P1 #17: /recent-signups returns full player rows (email/phone/dob), so
// this router is audited too.
router.use(auditPiiAccess());

// GET /api/admin/data/stats
router.get('/stats', requireAdmin, async (_req, res) => {
  try {
    const [
      athleteRes,
      coachRes,
      pendingRes,
      messagesTodayRes,
      newSignupsRes,
      activeSubsRes,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(schema.players),
      db.select({ count: sql<number>`count(*)::int` }).from(schema.coaches),
      db.select({ count: sql<number>`count(*)::int` })
        .from(schema.coaches)
        .where(eq(schema.coaches.verifiedStatus, false)),
      db.select({ count: sql<number>`count(*)::int` })
        .from(schema.messages)
        .where(sql`created_at >= current_date`),
      db.select({ count: sql<number>`count(*)::int` })
        .from(schema.players)
        .where(sql`created_at > now() - interval '7 days'`),
      db.select({ count: sql<number>`count(*)::int` })
        .from(schema.playerSubscriptions)
        .where(eq(schema.playerSubscriptions.status, 'active')),
    ]);

    res.json({
      success: true,
      data: {
        totalAthletes: athleteRes[0]?.count ?? 0,
        totalCoaches: coachRes[0]?.count ?? 0,
        pendingVerifications: pendingRes[0]?.count ?? 0,
        messagesToday: messagesTodayRes[0]?.count ?? 0,
        newSignupsThisWeek: newSignupsRes[0]?.count ?? 0,
        activeSubscriptions: activeSubsRes[0]?.count ?? 0,
      },
    });
  } catch (err) {
    console.error('[admin/stats]', err);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

// GET /api/admin/data/recent-signups
router.get('/recent-signups', requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(schema.players)
      .orderBy(desc(schema.players.createdAt))
      .limit(20);

    const data = rows.map(({ passwordHash: _ph, ...rest }) => rest);
    res.json({ success: true, data });
  } catch (err) {
    console.error('[admin/recent-signups]', err);
    res.status(500).json({ success: false, error: 'Failed to fetch recent signups' });
  }
});

// PATCH /api/admin/data/users/:id/toggle-diamond
router.patch('/users/:id/toggle-diamond', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(String(req.params.id), 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid user id' });
    }
    const diamondOverride = Boolean(req.body?.diamondOverride);
    const [updated] = await db
      .update(schema.players)
      .set({ diamondOverride })
      .where(eq(schema.players.id, userId))
      .returning({ id: schema.players.id, diamondOverride: schema.players.diamondOverride });
    if (!updated) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[admin/toggle-diamond]', err);
    res.status(500).json({ success: false, error: 'Failed to toggle diamond access' });
  }
});

export { router as adminStatsRouter };
