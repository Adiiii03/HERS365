/**
 * Hermes API Routes — Dashboard endpoints for the AI agent
 *
 * Mount at /api/admin/hermes (behind requireAdmin)
 */
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAdmin } from '../auth';
import {
  runHermes,
  getHermesMemory,
  getActiveAlerts,
  acknowledgeAlert,
  triageInsight,
  getAnalyticsTrends,
  getHermesConfigStatus,
} from './hermes-agent';

const router = express.Router();

// All Hermes routes are admin-only
router.use(requireAdmin);

// GET /api/admin/hermes/status — Current Hermes state
router.get('/status', (req: Request, res: Response) => {
  const memory = getHermesMemory();
  res.json({
    status: 'active',
    totalRuns: memory.totalRuns,
    lastRunAt: memory.lastRunAt,
    totalLearnings: memory.learnings.length,
    openSecurityFindings: memory.learnings.filter(l => l.category === 'security' && !l.resolved).length,
    openProductInsights: memory.productInsights.filter(i => i.status === 'new').length,
    criticalAlerts: memory.activeAlerts.filter(a => !a.acknowledged && a.severity === 'critical').length,
    budget: getHermesConfigStatus(),
  });
});

// POST /api/admin/hermes/scan — Trigger an immediate scan
router.post('/scan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { report, memory } = await runHermes();
    res.json({
      success: true,
      runNumber: memory.totalRuns,
      report,
      summary: {
        learnings: memory.learnings.length,
        openIssues: memory.learnings.filter(l => !l.resolved).length,
        resolvedIssues: memory.learnings.filter(l => l.resolved).length,
        productInsights: memory.productInsights.filter(i => i.status === 'new').length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/hermes/memory — Full memory dump
router.get('/memory', (req: Request, res: Response) => {
  res.json(getHermesMemory());
});

// GET /api/admin/hermes/alerts — Active alerts
router.get('/alerts', (req: Request, res: Response) => {
  res.json(getActiveAlerts());
});

// POST /api/admin/hermes/alerts/:id/acknowledge — Acknowledge an alert
router.post('/alerts/:id/acknowledge', (req: Request, res: Response) => {
  const ok = acknowledgeAlert(String(req.params.id));
  if (!ok) return res.status(404).json({ error: 'Alert not found' });
  res.json({ success: true });
});

// GET /api/admin/hermes/learnings — All learnings
router.get('/learnings', (req: Request, res: Response) => {
  const memory = getHermesMemory();
  const category = req.query.category as string | undefined;
  const resolved = req.query.resolved === 'true' ? true : req.query.resolved === 'false' ? false : undefined;

  let learnings = memory.learnings;
  if (category) learnings = learnings.filter(l => l.category === category);
  if (resolved !== undefined) learnings = learnings.filter(l => l.resolved === resolved);

  res.json(learnings);
});

// GET /api/admin/hermes/insights — Product insights
router.get('/insights', (req: Request, res: Response) => {
  const memory = getHermesMemory();
  const status = req.query.status as string | undefined;
  let insights = memory.productInsights;
  if (status) insights = insights.filter(i => i.status === status);
  res.json(insights);
});

// POST /api/admin/hermes/insights/:id/triage — Triage a product insight
router.post('/insights/:id/triage', (req: Request, res: Response) => {
  const { status } = req.body;
  if (!['new', 'triaged', 'addressed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be: new, triaged, addressed' });
  }
  const ok = triageInsight(String(req.params.id), status);
  if (!ok) return res.status(404).json({ error: 'Insight not found' });
  res.json({ success: true });
});

// GET /api/admin/hermes/analytics — Analytics trend data
router.get('/analytics', (req: Request, res: Response) => {
  res.json(getAnalyticsTrends());
});

// GET /api/admin/hermes/report — Latest report text
router.get('/report', (req: Request, res: Response) => {
  const memory = getHermesMemory();
  const latest = memory.analyticsSnapshots[memory.analyticsSnapshots.length - 1];
  res.json({
    lastRunAt: memory.lastRunAt,
    totalRuns: memory.totalRuns,
    latestMetrics: latest?.metrics ?? null,
    latestTrends: latest?.trends ?? null,
    openSecurityIssues: memory.learnings.filter(l => l.category === 'security' && !l.resolved),
    newProductInsights: memory.productInsights.filter(i => i.status === 'new'),
    criticalAlerts: memory.activeAlerts.filter(a => !a.acknowledged),
  });
});

export default router;
