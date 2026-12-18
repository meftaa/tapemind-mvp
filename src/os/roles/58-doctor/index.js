// Role 58 — Doctor / system health (P1, deterministic). Summarises runtime health from counters and the
// evidence log: failures, denials, blocked live attempts, emergency-stop state and evidence integrity.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  const c = ctx.counters();
  const chain = ctx.evidenceVerify();
  const stop = ctx.stopState();
  const findings = [];
  if (!chain.ok) findings.push({ severity: 'FAIL', detail: `evidence chain broken at ${chain.firstBad}` });
  if (stop.stopped) findings.push({ severity: 'WARNING', detail: 'emergency stop is active (human control)' });
  for (const [role, r] of Object.entries(c.byRole)) if (r.failed > 0) findings.push({ severity: 'WARNING', detail: `${role}: ${r.failed} failed invocation(s)` });
  const health = findings.some((f) => f.severity === 'FAIL') ? 'FAIL' : findings.length ? 'WARNING' : 'OK';
  return report(ctx, 'health', { health, findings, counters: { invocations: c.invocations, completed: c.completed, failed: c.failed, denied: c.denied, liveBlocked: c.liveBlocked }, evidenceChain: chain.ok });
}

export async function example() { return {}; }
