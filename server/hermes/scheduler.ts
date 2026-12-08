/**
 * Hermes Scheduler — Automatic background scan cycles
 *
 * Runs Hermes on a configurable interval (default: every 4 hours).
 * Each scan cycle makes Hermes smarter by accumulating learnings.
 *
 * Import and call `startHermesScheduler()` from your server entry point.
 */
import { runHermes } from './hermes-agent';

let intervalHandle: ReturnType<typeof setInterval> | null = null;

const DEFAULT_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4 hours

function getIntervalMs(): number {
  const envVal = process.env.HERMES_SCAN_INTERVAL_MS;
  if (envVal) {
    const n = Number(envVal);
    if (Number.isFinite(n) && n >= 60_000) return n; // minimum 1 minute
  }
  return DEFAULT_INTERVAL_MS;
}

export function startHermesScheduler(): void {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
    return;
  }
  if (intervalHandle) {
    console.log('[hermes/scheduler] Already running.');
    return;
  }

  const intervalMs = getIntervalMs();
  const intervalDesc = intervalMs >= 3_600_000
    ? `${(intervalMs / 3_600_000).toFixed(1)}h`
    : `${(intervalMs / 60_000).toFixed(0)}m`;

  console.log(`[hermes/scheduler] 🤖 Starting Hermes AI Agent (scan every ${intervalDesc})`);

  // Run initial scan after a 30-second warm-up delay (let the server fully boot)
  setTimeout(async () => {
    console.log('[hermes/scheduler] Running initial scan...');
    try {
      await runHermes();
    } catch (err) {
      console.error('[hermes/scheduler] Initial scan failed:', err);
    }
  }, 30_000);

  // Schedule recurring scans
  intervalHandle = setInterval(async () => {
    try {
      await runHermes();
    } catch (err) {
      console.error('[hermes/scheduler] Scheduled scan failed:', err);
    }
  }, intervalMs);

  // Don't let the interval keep the process alive if everything else shuts down
  if (intervalHandle && typeof intervalHandle === 'object' && 'unref' in intervalHandle) {
    intervalHandle.unref();
  }
}

export function stopHermesScheduler(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    console.log('[hermes/scheduler] Stopped.');
  }
}

export function isHermesRunning(): boolean {
  return intervalHandle !== null;
}

export default { startHermesScheduler, stopHermesScheduler, isHermesRunning };
