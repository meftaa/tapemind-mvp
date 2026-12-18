// Role 30 — Ghost (P3, deterministic, disabled until condition). Background jobs must be VISIBLE,
// bounded and cancellable: each step is written to the evidence log, a hidden job is refused, and a
// cancelled job stops at once.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const jobs = (input.jobs ?? []).slice(0, 10);
  const results = [];
  for (const j of jobs) {
    if (j.hidden || j.silent) { results.push({ name: j.name, status: 'REFUSED_HIDDEN' }); continue; }
    const steps = Math.min(Number(j.steps) || 0, 100);
    let done = 0;
    for (let s = 0; s < steps; s++) { if (j.cancelAt !== undefined && s >= j.cancelAt) break; ctx.tick(); done++; }
    const status = done < steps ? 'CANCELLED' : 'COMPLETED';
    ctx.log('background_job', { name: String(j.name ?? 'job').slice(0, 40), steps: done, status });
    results.push({ name: j.name, status, steps: done });
  }
  if (ctx.can('write.state')) ctx.state.set('jobs', results);
  return report(ctx, 'background-jobs', { results, visible: true });
}

export async function example() { return { jobs: [{ name: 'index', steps: 5 }, { name: 'secret', steps: 5, hidden: true }] }; }
