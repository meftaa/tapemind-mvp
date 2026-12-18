// Role 71 — Time (P2, deterministic). Schedules, retry backoff, freshness windows, rate limits and
// expiry, all on the simulated clock. The human emergency stop is the stop route for every schedule.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const now = ctx.nowMs(); const out = { now: ctx.now() };
  if (input.schedule) { const { everyMs, count } = input.schedule; const start = Date.parse(input.schedule.startAt ?? ctx.now()); out.schedule = Number.isInteger(everyMs) && everyMs > 0 && Number.isInteger(count) && count > 0 && count <= 1000 ? Array.from({ length: count }, (_, i) => new Date(start + i * everyMs).toISOString()) : 'REFUSED: schedule needs everyMs > 0 and 1..1000 runs'; }
  if (input.retries) { const max = Math.min(input.retries.max ?? 3, 10); const base = input.retries.backoffMs ?? 1000; out.retryBackoffMs = Array.from({ length: max }, (_, i) => Math.min(base * 2 ** i, 15 * 60_000)); }
  if (input.freshness) { const age = now - Date.parse(input.freshness.observedAt); out.freshness = !Number.isFinite(age) ? 'UNKNOWN' : age < 0 ? 'CLOCK_DISCREPANCY' : age > input.freshness.maxAgeMs ? 'STALE' : 'FRESH'; }
  if (input.rateLimit) { const win = (input.rateLimit.requests ?? []).filter((t) => now - Date.parse(t) < 60_000).length; out.rateLimit = win >= input.rateLimit.perMinute ? 'LIMITED' : 'OK'; out.inLastMinute = win; }
  if (input.expiry) { const e = Date.parse(input.expiry.expiresAt); out.expiry = !Number.isFinite(e) ? 'NO_EXPIRY_REFUSED' : e <= now ? 'EXPIRED' : 'VALID'; }
  out.stopRoute = 'Human emergency stop (role 8) pauses every schedule.';
  out.paused = ctx.stopState().stopped;
  return report(ctx, 'time', out);
}

export async function example() { return { schedule: { everyMs: 60_000, count: 3 }, retries: { max: 4, backoffMs: 500 }, freshness: { observedAt: '2025-12-31T23:50:00.000Z', maxAgeMs: 300_000 }, expiry: { expiresAt: '2026-01-02T00:00:00.000Z' } }; }
