// Role 19 — Infinity (P3, deterministic, disabled until condition). Bounded recurring job planner: it
// refuses unbounded jobs (no run limit, no expiry, no step budget) and returns the bounded schedule on
// the simulated clock. It never loops forever; the human emergency stop halts every schedule.
import { report } from '../_shared.js';

export const LIMITS = Object.freeze({ maxRuns: 1000, minEveryMs: 60_000, maxSpanMs: 30 * 24 * 3600_000 });

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const j = input.job ?? {};
  const problems = [];
  if (!Number.isInteger(j.maxRuns) || j.maxRuns < 1 || j.maxRuns > LIMITS.maxRuns) problems.push(`maxRuns must be 1..${LIMITS.maxRuns}`);
  if (!Number.isInteger(j.everyMs) || j.everyMs < LIMITS.minEveryMs) problems.push(`everyMs must be at least ${LIMITS.minEveryMs}`);
  const exp = Date.parse(j.expiresAt ?? '');
  if (!Number.isFinite(exp) || exp <= ctx.nowMs() || exp - ctx.nowMs() > LIMITS.maxSpanMs) problems.push('expiresAt must be in the future and within 30 days');
  if (!Number.isInteger(j.stepBudget) || j.stepBudget < 1) problems.push('stepBudget is required');
  if (problems.length) return report(ctx, 'recurring-job', { accepted: false, problems, reason: 'Unbounded or under-specified jobs are refused.' });
  const runs = [];
  for (let i = 0, t = ctx.nowMs() + j.everyMs; i < j.maxRuns && t <= exp; i++, t += j.everyMs) runs.push(new Date(t).toISOString());
  return report(ctx, 'recurring-job', { accepted: true, name: String(j.name ?? 'job').slice(0, 40), plannedRuns: runs.length, firstRuns: runs.slice(0, 5), lastRun: runs.at(-1) ?? null, stopRoute: 'Human emergency stop (role 8) halts all runs.', paused: ctx.stopState().stopped });
}

export async function example() { return { job: { name: 'watch', everyMs: 3_600_000, maxRuns: 24, stepBudget: 1000, expiresAt: '2026-01-02T00:00:00.000Z' } }; }
