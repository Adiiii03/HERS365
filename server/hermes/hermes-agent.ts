/**
 * HERMES AI AGENT — Self-Learning Analytics, Security & Product Intelligence
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Hermes is a persistent AI agent that continuously monitors the HERS365
 * platform.  It learns from every scan cycle, building a knowledge base of
 * patterns, anomalies, and improvements.  Each run makes it smarter.
 *
 * Three personas:
 *   🔒 IT Security Specialist  — vulnerability scanning, dependency audits
 *   📊 Analytics Manager        — user engagement, performance, error rates
 *   🎯 Product Manager          — feature usage, UX gaps, growth signals
 *
 * Storage:  hermes/memory.json   — persistent learnings across runs
 * Logs:     hermes/reports/      — timestamped scan reports
 */

import fs from 'fs';
import path from 'path';
import { db } from '../db';
import * as schema from '../schema';
import { sql, eq, desc, count, gt, lt, and } from 'drizzle-orm';

// ─── CONSTANTS ──────────────────────────────────────────────────────────────

const HERMES_DIR = path.resolve(import.meta.dirname, '.');
const MEMORY_PATH = path.join(HERMES_DIR, 'memory.json');
const REPORTS_DIR = path.join(HERMES_DIR, 'reports');

// ─── TYPES ──────────────────────────────────────────────────────────────────

export interface HermesMemory {
  version: number;
  createdAt: string;
  lastRunAt: string;
  totalRuns: number;
  learnings: Learning[];
  securityFindings: SecurityFinding[];
  analyticsSnapshots: AnalyticsSnapshot[];
  productInsights: ProductInsight[];
  knownPatterns: KnownPattern[];
  activeAlerts: Alert[];
}

interface Learning {
  id: string;
  discoveredAt: string;
  category: 'security' | 'analytics' | 'product';
  title: string;
  description: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  resolved: boolean;
  resolvedAt?: string;
  occurrences: number;
}

interface SecurityFinding {
  id: string;
  timestamp: string;
  type: 'dependency_vuln' | 'auth_anomaly' | 'rate_limit_breach' | 'error_spike' | 'data_exposure' | 'config_drift';
  title: string;
  details: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'acknowledged' | 'resolved';
  recommendation: string;
}

interface AnalyticsSnapshot {
  timestamp: string;
  metrics: {
    totalUsers: number;
    totalCoaches: number;
    totalParents: number;
    activeUsersLast24h: number;
    totalPosts: number;
    totalMessages: number;
    totalEvents: number;
    errorRate: number;
    avgResponseTime?: number;
    signupsToday: number;
    revenueTotal: number;
    subscriptionConversions: number;
  };
  trends: {
    userGrowthRate: number;      // % change from previous snapshot
    engagementRate: number;       // active/total ratio
    errorTrend: 'improving' | 'stable' | 'degrading';
    revenueTrend: 'up' | 'flat' | 'down';
  };
}

interface ProductInsight {
  id: string;
  discoveredAt: string;
  type: 'feature_gap' | 'ux_friction' | 'growth_signal' | 'churn_risk' | 'engagement_drop';
  title: string;
  evidence: string;
  recommendation: string;
  priority: 'low' | 'medium' | 'high';
  status: 'new' | 'triaged' | 'addressed';
}

interface KnownPattern {
  pattern: string;
  firstSeen: string;
  lastSeen: string;
  count: number;
  classification: 'normal' | 'anomaly' | 'resolved_issue';
}

interface Alert {
  id: string;
  createdAt: string;
  category: 'security' | 'performance' | 'compliance' | 'growth';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  acknowledged: boolean;
}

// ─── MEMORY MANAGEMENT (the "learns and grows" part) ────────────────────────

function loadMemory(): HermesMemory {
  try {
    if (fs.existsSync(MEMORY_PATH)) {
      const raw = fs.readFileSync(MEMORY_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('[hermes] Failed to load memory, starting fresh:', err);
  }
  return createFreshMemory();
}

function saveMemory(memory: HermesMemory): void {
  fs.mkdirSync(HERMES_DIR, { recursive: true });
  fs.writeFileSync(MEMORY_PATH, JSON.stringify(memory, null, 2));
}

function createFreshMemory(): HermesMemory {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    lastRunAt: new Date().toISOString(),
    totalRuns: 0,
    learnings: [],
    securityFindings: [],
    analyticsSnapshots: [],
    productInsights: [],
    knownPatterns: [],
    activeAlerts: [],
  };
}

function generateId(): string {
  return `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── LEARNING ENGINE ────────────────────────────────────────────────────────
// Hermes "learns" by comparing current state to historical snapshots.
// If it sees the same anomaly repeatedly, it escalates severity.
// If a previously seen issue disappears, it marks it resolved.

function addOrUpdateLearning(
  memory: HermesMemory,
  category: Learning['category'],
  title: string,
  description: string,
  severity: Learning['severity'],
): void {
  const existing = memory.learnings.find(l => l.title === title && l.category === category);
  if (existing) {
    existing.occurrences++;
    existing.description = description;
    // Auto-escalate if the same issue keeps appearing
    if (existing.occurrences >= 5 && existing.severity === 'low') existing.severity = 'medium';
    if (existing.occurrences >= 10 && existing.severity === 'medium') existing.severity = 'high';
    if (existing.resolved) {
      existing.resolved = false;
      existing.resolvedAt = undefined;
    }
  } else {
    memory.learnings.push({
      id: generateId(),
      discoveredAt: new Date().toISOString(),
      category,
      title,
      description,
      severity,
      resolved: false,
      occurrences: 1,
    });
  }
}

function markResolvedIfGone(memory: HermesMemory, category: Learning['category'], activeTitles: string[]): void {
  memory.learnings
    .filter(l => l.category === category && !l.resolved)
    .forEach(l => {
      if (!activeTitles.includes(l.title)) {
        l.resolved = true;
        l.resolvedAt = new Date().toISOString();
      }
    });
}

function detectTrends(snapshots: AnalyticsSnapshot[]): AnalyticsSnapshot['trends'] {
  const defaults: AnalyticsSnapshot['trends'] = {
    userGrowthRate: 0,
    engagementRate: 0,
    errorTrend: 'stable',
    revenueTrend: 'flat',
  };

  if (snapshots.length < 2) return defaults;

  const prev = snapshots[snapshots.length - 2];
  const curr = snapshots[snapshots.length - 1];

  const userGrowthRate = prev.metrics.totalUsers > 0
    ? ((curr.metrics.totalUsers - prev.metrics.totalUsers) / prev.metrics.totalUsers) * 100
    : 0;

  const engagementRate = curr.metrics.totalUsers > 0
    ? (curr.metrics.activeUsersLast24h / curr.metrics.totalUsers) * 100
    : 0;

  const errorTrend: AnalyticsSnapshot['trends']['errorTrend'] =
    curr.metrics.errorRate < prev.metrics.errorRate * 0.8 ? 'improving' :
    curr.metrics.errorRate > prev.metrics.errorRate * 1.2 ? 'degrading' : 'stable';

  const revenueTrend: AnalyticsSnapshot['trends']['revenueTrend'] =
    curr.metrics.revenueTotal > prev.metrics.revenueTotal * 1.05 ? 'up' :
    curr.metrics.revenueTotal < prev.metrics.revenueTotal * 0.95 ? 'down' : 'flat';

  return { userGrowthRate, engagementRate, errorTrend, revenueTrend };
}

// ─── PERSONA 1: IT SECURITY SPECIALIST ──────────────────────────────────────

async function runSecurityScan(memory: HermesMemory): Promise<void> {
  console.log('[hermes/security] 🔒 Running security scan...');
  const activeTitles: string[] = [];

  // 1. Check for env var security
  const criticalEnvVars = ['JWT_SECRET', 'SESSION_SECRET', 'DATABASE_URL'];
  for (const envVar of criticalEnvVars) {
    if (!process.env[envVar]) {
      const title = `Missing critical env var: ${envVar}`;
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title, `Environment variable ${envVar} is not set.`, 'critical');
    }
  }

  // 2. JWT_SECRET strength check
  const jwtSecret = process.env.JWT_SECRET;
  if (jwtSecret) {
    if (jwtSecret.length < 32) {
      const title = 'JWT_SECRET too short';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title, `JWT_SECRET is only ${jwtSecret.length} chars. Min 32 required.`, 'critical');
    }
    if (/^(secret|password|test|dev|123)/i.test(jwtSecret)) {
      const title = 'JWT_SECRET appears to be a default/weak value';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title, 'JWT_SECRET matches a common weak pattern.', 'high');
    }
  }

  // 3. Demo mode check in production
  if (process.env.NODE_ENV === 'production' && process.env.DEMO_ENABLED === 'true') {
    const title = 'DEMO_ENABLED is true in production';
    activeTitles.push(title);
    addOrUpdateLearning(memory, 'security', title, 'Demo login is enabled in production — anyone can impersonate users.', 'critical');
    memory.activeAlerts.push({
      id: generateId(),
      createdAt: new Date().toISOString(),
      category: 'security',
      title: '🚨 DEMO MODE IN PRODUCTION',
      message: 'DEMO_ENABLED=true in production. Disable immediately.',
      severity: 'critical',
      acknowledged: false,
    });
  }

  // 4. Registration gate check
  if (process.env.NODE_ENV === 'production' && process.env.REGISTRATION_ENABLED === 'true') {
    const title = 'Registration is open in production';
    activeTitles.push(title);
    addOrUpdateLearning(memory, 'security', title, 'REGISTRATION_ENABLED=true. Verify this is intentional.', 'info');
  }

  // 5. CORS origin check
  const allowedOrigins = process.env.ALLOWED_ORIGINS || '';
  if (allowedOrigins.includes('localhost') && process.env.NODE_ENV === 'production') {
    const title = 'CORS allows localhost in production';
    activeTitles.push(title);
    addOrUpdateLearning(memory, 'security', title, 'ALLOWED_ORIGINS includes localhost. Remove for production.', 'medium');
  }

  // 6. Database-level checks: look for accounts with suspicious patterns
  try {
    // Check for admin accounts (should be few)
    const adminCount = await db.select({ count: sql<number>`count(*)::int` })
      .from(schema.players)
      .where(eq((schema.players as any).role, 'admin'));

    if ((adminCount[0]?.count ?? 0) > 10) {
      const title = 'Unusually high admin account count';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title,
        `${adminCount[0]?.count} admin accounts detected. Review for unauthorized escalation.`, 'high');
    }
  } catch (err) {
    // Schema may not have 'role' column — skip gracefully
  }

  // 7. Zero added model API budget & local-inference isolation checks for Hermes
  const hermesCfg = getHermesConfigStatus();
  if (!hermesCfg.localEndpointValid) {
    const title = 'Non-local Hermes model endpoint blocked';
    activeTitles.push(title);
    addOrUpdateLearning(
      memory,
      'security',
      title,
      `HERMES_OLLAMA_URL (${hermesCfg.ollamaUrl}) is not loopback/private. Blocking outbound model calls to enforce $0 added API budget and prevent data leakage.`,
      'high',
    );
  }

  // 8. Check for Stripe configuration in production
  if (process.env.NODE_ENV === 'production') {
    const stripeKey = process.env.STRIPE_SECRET_KEY || '';
    if (stripeKey.startsWith('sk_test_')) {
      const title = 'Using Stripe TEST key in production';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title, 'Stripe test key detected in production. Switch to live key.', 'critical');
    }
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      const title = 'Missing STRIPE_WEBHOOK_SECRET';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'security', title, 'Webhook signature verification is disabled.', 'high');
    }
  }

  // Mark previously seen security issues as resolved if not found this run
  markResolvedIfGone(memory, 'security', activeTitles);

  console.log(`[hermes/security] ✅ Scan complete. ${activeTitles.length} active findings.`);
}

// ─── PERSONA 2: ANALYTICS MANAGER ──────────────────────────────────────────

async function runAnalytics(memory: HermesMemory): Promise<void> {
  console.log('[hermes/analytics] 📊 Running analytics collection...');

  try {
    // Core platform metrics
    const [playerCount] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.players);
    const [coachCount] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.coaches);

    let parentCount = { count: 0 };
    try {
      const [pc] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.parents);
      parentCount = pc;
    } catch { /* parents table may not exist */ }

    let postCount = { count: 0 };
    try {
      const [poc] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.posts);
      postCount = poc;
    } catch { /* posts table may not exist */ }

    let eventCount = { count: 0 };
    try {
      const [ec] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.events);
      eventCount = ec;
    } catch { /* events table may not exist */ }

    let messageCount = { count: 0 };
    try {
      const [mc] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.messages);
      messageCount = mc;
    } catch { /* messages table may not exist */ }

    // Revenue metrics
    let revenueTotal = 0;
    try {
      const [rev] = await db.select({
        total: sql<number>`coalesce(sum(amount), 0)::int`,
      }).from(schema.payments).where(eq(schema.payments.status, 'completed'));
      revenueTotal = rev?.total ?? 0;
    } catch { /* payments table may not exist */ }

    // Subscription metrics
    let subscriptionCount = 0;
    try {
      const [sc] = await db.select({ count: sql<number>`count(*)::int` })
        .from(schema.subscriptionPlans);
      subscriptionCount = sc?.count ?? 0;
    } catch { /* subscriptions table may not exist */ }

    const snapshot: AnalyticsSnapshot = {
      timestamp: new Date().toISOString(),
      metrics: {
        totalUsers: playerCount?.count ?? 0,
        totalCoaches: coachCount?.count ?? 0,
        totalParents: parentCount?.count ?? 0,
        activeUsersLast24h: 0, // Would need login tracking
        totalPosts: postCount?.count ?? 0,
        totalMessages: messageCount?.count ?? 0,
        totalEvents: eventCount?.count ?? 0,
        errorRate: 0,
        signupsToday: 0,
        revenueTotal,
        subscriptionConversions: subscriptionCount,
      },
      trends: detectTrends(memory.analyticsSnapshots),
    };

    memory.analyticsSnapshots.push(snapshot);

    // Keep last 90 snapshots (90 scan cycles)
    if (memory.analyticsSnapshots.length > 90) {
      memory.analyticsSnapshots = memory.analyticsSnapshots.slice(-90);
    }

    // Generate analytics-based learnings
    const activeTitles: string[] = [];

    if (snapshot.metrics.totalUsers === 0) {
      const title = 'Zero users in database';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'analytics', title, 'No players registered. Database may need seeding.', 'info');
    }

    if (snapshot.trends.errorTrend === 'degrading') {
      const title = 'Error rate increasing';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'analytics', title,
        'Error rate has increased >20% from previous scan. Investigate logs.', 'high');
    }

    if (snapshot.trends.userGrowthRate < -10) {
      const title = 'User count declining';
      activeTitles.push(title);
      addOrUpdateLearning(memory, 'analytics', title,
        `User count dropped ${Math.abs(snapshot.trends.userGrowthRate).toFixed(1)}% since last scan.`, 'medium');
    }

    markResolvedIfGone(memory, 'analytics', activeTitles);

    console.log(`[hermes/analytics] ✅ Snapshot captured. ${playerCount?.count ?? 0} users, ${coachCount?.count ?? 0} coaches.`);
  } catch (err) {
    console.error('[hermes/analytics] ❌ Analytics collection failed:', err);
    addOrUpdateLearning(memory, 'analytics', 'Analytics collection failure',
      `Error: ${err instanceof Error ? err.message : String(err)}`, 'medium');
  }
}

// ─── PERSONA 3: PRODUCT MANAGER ────────────────────────────────────────────

async function runProductIntelligence(memory: HermesMemory): Promise<void> {
  console.log('[hermes/product] 🎯 Running product intelligence scan...');

  try {
    const latest = memory.analyticsSnapshots[memory.analyticsSnapshots.length - 1];
    if (!latest) return;

    const m = latest.metrics;

    // 1. Feature adoption signals
    if (m.totalPosts === 0 && m.totalUsers > 10) {
      addProductInsight(memory, 'engagement_drop', 'Zero community posts',
        `${m.totalUsers} users registered but no posts created.`,
        'Consider adding onboarding prompts or content templates to encourage posting.',
        'medium');
    }

    if (m.totalMessages === 0 && m.totalCoaches > 0 && m.totalUsers > 5) {
      addProductInsight(memory, 'feature_gap', 'No messaging activity',
        `${m.totalCoaches} coaches and ${m.totalUsers} athletes but zero messages.`,
        'Review messaging UX — coach-initiated contact may need better discoverability.',
        'high');
    }

    // 2. Conversion funnel
    if (m.totalUsers > 20 && m.subscriptionConversions === 0) {
      addProductInsight(memory, 'churn_risk', 'Zero paid subscriptions',
        `${m.totalUsers} users but no active subscriptions.`,
        'Review subscription pricing, free trial offering, and paywall placement.',
        'high');
    }

    // 3. Growth signals
    if (latest.trends.userGrowthRate > 20) {
      addProductInsight(memory, 'growth_signal', 'Strong user growth detected',
        `${latest.trends.userGrowthRate.toFixed(1)}% growth rate.`,
        'Great momentum! Consider referral programs to accelerate.',
        'low');
    }

    // 4. Coach-to-athlete ratio
    if (m.totalCoaches > 0 && m.totalUsers > 0) {
      const ratio = m.totalUsers / m.totalCoaches;
      if (ratio > 100) {
        addProductInsight(memory, 'growth_signal', 'High athlete-to-coach ratio',
          `${ratio.toFixed(0)}:1 athlete-to-coach ratio.`,
          'Consider coach recruitment campaigns to improve coverage.',
          'medium');
      }
    }

    // 5. Event engagement
    if (m.totalEvents === 0) {
      addProductInsight(memory, 'feature_gap', 'No events created',
        'Events feature exists but has zero entries.',
        'Seed with upcoming flag football events/camps to drive engagement.',
        'medium');
    }

    console.log(`[hermes/product] ✅ Product scan complete. ${memory.productInsights.filter(i => i.status === 'new').length} new insights.`);
  } catch (err) {
    console.error('[hermes/product] ❌ Product intelligence failed:', err);
  }
}

function addProductInsight(
  memory: HermesMemory,
  type: ProductInsight['type'],
  title: string,
  evidence: string,
  recommendation: string,
  priority: ProductInsight['priority'],
): void {
  const existing = memory.productInsights.find(i => i.title === title);
  if (existing) {
    existing.evidence = evidence; // Update with latest data
    return; // Don't duplicate
  }
  memory.productInsights.push({
    id: generateId(),
    discoveredAt: new Date().toISOString(),
    type,
    title,
    evidence,
    recommendation,
    priority,
    status: 'new',
  });
}

// ─── REPORT GENERATION ─────────────────────────────────────────────────────

function generateReport(memory: HermesMemory): string {
  const now = new Date().toISOString();
  const latest = memory.analyticsSnapshots[memory.analyticsSnapshots.length - 1];
  const openSecurityIssues = memory.learnings.filter(l => l.category === 'security' && !l.resolved);
  const openProductInsights = memory.productInsights.filter(i => i.status === 'new');
  const critAlerts = memory.activeAlerts.filter(a => !a.acknowledged && a.severity === 'critical');

  let report = `
════════════════════════════════════════════════════════════════════════
  HERMES AI AGENT — Scan Report #${memory.totalRuns}
  ${now}
════════════════════════════════════════════════════════════════════════

SUMMARY
───────
  Total Scans:              ${memory.totalRuns}
  Learnings Accumulated:    ${memory.learnings.length}
  Open Security Findings:   ${openSecurityIssues.length}
  Product Insights:         ${openProductInsights.length}
  Critical Alerts:          ${critAlerts.length}

`;

  if (critAlerts.length > 0) {
    report += `🚨 CRITICAL ALERTS\n${'─'.repeat(40)}\n`;
    for (const a of critAlerts) {
      report += `  [${a.severity.toUpperCase()}] ${a.title}\n  ${a.message}\n\n`;
    }
  }

  if (latest) {
    report += `📊 PLATFORM METRICS\n${'─'.repeat(40)}\n`;
    report += `  Athletes:       ${latest.metrics.totalUsers}\n`;
    report += `  Coaches:        ${latest.metrics.totalCoaches}\n`;
    report += `  Parents:        ${latest.metrics.totalParents}\n`;
    report += `  Posts:           ${latest.metrics.totalPosts}\n`;
    report += `  Messages:        ${latest.metrics.totalMessages}\n`;
    report += `  Events:          ${latest.metrics.totalEvents}\n`;
    report += `  Revenue:         $${(latest.metrics.revenueTotal / 100).toFixed(2)}\n`;
    report += `  Subscriptions:   ${latest.metrics.subscriptionConversions}\n`;
    report += `  User Growth:     ${latest.trends.userGrowthRate.toFixed(1)}%\n`;
    report += `  Engagement:      ${latest.trends.engagementRate.toFixed(1)}%\n`;
    report += `  Error Trend:     ${latest.trends.errorTrend}\n`;
    report += `  Revenue Trend:   ${latest.trends.revenueTrend}\n\n`;
  }

  if (openSecurityIssues.length > 0) {
    report += `🔒 SECURITY FINDINGS\n${'─'.repeat(40)}\n`;
    for (const f of openSecurityIssues) {
      report += `  [${f.severity.toUpperCase()}] ${f.title} (seen ${f.occurrences}x)\n`;
      report += `    ${f.description}\n\n`;
    }
  }

  if (openProductInsights.length > 0) {
    report += `🎯 PRODUCT INSIGHTS\n${'─'.repeat(40)}\n`;
    for (const i of openProductInsights) {
      report += `  [${i.priority.toUpperCase()}] ${i.title}\n`;
      report += `    Evidence: ${i.evidence}\n`;
      report += `    Action:   ${i.recommendation}\n\n`;
    }
  }

  // Self-improvement log
  const recentLearnings = memory.learnings.filter(l => l.resolved).slice(-5);
  if (recentLearnings.length > 0) {
    report += `🧠 RESOLVED ISSUES (Hermes learned from these)\n${'─'.repeat(40)}\n`;
    for (const l of recentLearnings) {
      report += `  ✅ ${l.title} — resolved ${l.resolvedAt}\n`;
    }
    report += '\n';
  }

  report += `${'═'.repeat(70)}\n`;
  report += `  Hermes v1 — Run ${memory.totalRuns} — Memory: ${memory.learnings.length} learnings\n`;
  report += `${'═'.repeat(70)}\n`;

  return report;
}

function saveReport(report: string, runNumber: number): string {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const filename = `hermes-report-${new Date().toISOString().replace(/[:.]/g, '-')}-run${runNumber}.txt`;
  const filepath = path.join(REPORTS_DIR, filename);
  fs.writeFileSync(filepath, report);
  return filepath;
}

// ─── MAIN ORCHESTRATOR ──────────────────────────────────────────────────────

export async function runHermes(): Promise<{ report: string; memory: HermesMemory }> {
  console.log('\n[hermes] ════════════════════════════════════════');
  console.log('[hermes] 🤖 Hermes AI Agent starting scan cycle...');
  console.log('[hermes] ════════════════════════════════════════\n');

  const memory = loadMemory();
  memory.totalRuns++;
  memory.lastRunAt = new Date().toISOString();

  // Run all three personas
  await runSecurityScan(memory);
  await runAnalytics(memory);
  await runProductIntelligence(memory);

  // Generate and save report
  const report = generateReport(memory);
  const reportPath = saveReport(report, memory.totalRuns);
  console.log(`[hermes] 📄 Report saved: ${reportPath}`);

  // Persist memory (this is how Hermes "learns")
  saveMemory(memory);
  console.log(`[hermes] 🧠 Memory saved. ${memory.learnings.length} total learnings.`);

  console.log('\n[hermes] ════════════════════════════════════════');
  console.log('[hermes] ✅ Scan cycle complete.');
  console.log('[hermes] ════════════════════════════════════════\n');

  return { report, memory };
}

// ─── API INTERFACE ──────────────────────────────────────────────────────────

/** Get current memory without running a scan */
export function getHermesMemory(): HermesMemory {
  return loadMemory();
}

/** Get only open alerts */
export function getActiveAlerts(): Alert[] {
  const memory = loadMemory();
  return memory.activeAlerts.filter(a => !a.acknowledged);
}

/** Acknowledge an alert */
export function acknowledgeAlert(alertId: string): boolean {
  const memory = loadMemory();
  const alert = memory.activeAlerts.find(a => a.id === alertId);
  if (!alert) return false;
  alert.acknowledged = true;
  saveMemory(memory);
  return true;
}

/** Triage a product insight */
export function triageInsight(insightId: string, status: ProductInsight['status']): boolean {
  const memory = loadMemory();
  const insight = memory.productInsights.find(i => i.id === insightId);
  if (!insight) return false;
  insight.status = status;
  saveMemory(memory);
  return true;
}

/** Get analytics trend data */
export function getAnalyticsTrends(): AnalyticsSnapshot[] {
  const memory = loadMemory();
  return memory.analyticsSnapshots;
}

export interface HermesConfigStatus {
  budgetMode: 'zero_added_api_cost';
  executionMode: 'deterministic_sql_and_code';
  paidCloudFallbacksEnabled: false;
  ollamaNoCloud: boolean;
  ollamaModel: string;
  ollamaUrl: string;
  localEndpointValid: boolean;
}

function isLoopbackOrPrivateUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]' || host === 'ollama';
  } catch {
    return false;
  }
}

/** Reports Hermes runtime posture: strictly $0 external API calls, local-only endpoints. */
export function getHermesConfigStatus(env: NodeJS.ProcessEnv = process.env): HermesConfigStatus {
  const ollamaUrl = (env.HERMES_OLLAMA_URL || env.OLLAMA_HOST || 'http://127.0.0.1:11434').trim();
  return {
    budgetMode: 'zero_added_api_cost',
    executionMode: 'deterministic_sql_and_code',
    paidCloudFallbacksEnabled: false,
    ollamaNoCloud: env.OLLAMA_NO_CLOUD !== '0',
    ollamaModel: env.HERMES_LOCAL_MODEL || 'gpt-oss:20b',
    ollamaUrl,
    localEndpointValid: isLoopbackOrPrivateUrl(ollamaUrl),
  };
}

export default {
  runHermes,
  getHermesMemory,
  getActiveAlerts,
  acknowledgeAlert,
  triageInsight,
  getAnalyticsTrends,
  getHermesConfigStatus,
};
