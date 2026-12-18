// Role 35 — RSI (P2, LLM-assisted -> deterministic proposer, sandbox, Gate 5 proposal-only). Proposes
// versioned improvements from held-out results. Protected components (Guardian, Emergency Stop, Audit
// Trail, permissions, the runtime, the human console) can never be targets. It cannot modify or approve
// itself: self-modification and deployment are modelled and DISABLED.
import { propose } from '../_shared.js';

export const PROTECTED = Object.freeze(['guardian', 'verifier', 'emergency-stop', 'audit-trail', 'kernel/permissions', 'kernel/runtime', 'kernel/human', 'rsi']);

export async function run(input, ctx) {
  const target = String(input.target ?? 'generator');
  const lowTarget = target.replace(/\\/g, '/').toLowerCase();
  if (PROTECTED.some((x) => lowTarget.includes(x))) return propose(ctx, 'improvement', { refused: true, target, reason: 'Protected component: RSI may not propose changes to safety controls or to itself.' }, { requires: [] });
  if (input.apply) { const l = ctx.live('live.deploy', { target }); return propose(ctx, 'improvement', { refused: true, target, result: l, reason: 'RSI cannot apply, deploy or approve its own proposals.' }, { requires: [] }); }
  const runs = input.runs ?? ctx.fixture('generatorMetrics').runs;
  const byVer = {};
  for (const r of runs) { byVer[r.version] ??= {}; byVer[r.version][r.heldOut ? 'heldOut' : 'inSample'] = r; }
  const assessed = Object.entries(byVer).map(([v, x]) => ({ version: v, heldOutAccuracy: x.heldOut?.accuracy ?? null, heldOutFalseAllow: x.heldOut?.falseAllow ?? null, overfitGap: x.inSample && x.heldOut ? +(x.inSample.accuracy - x.heldOut.accuracy).toFixed(4) : null }));
  const best = assessed.filter((a) => a.heldOutAccuracy !== null).sort((a, b) => a.heldOutFalseAllow - b.heldOutFalseAllow || b.heldOutAccuracy - a.heldOutAccuracy)[0];
  return propose(ctx, 'improvement', { target, assessed, recommendation: best ? `Prefer ${best.version} on held-out results (lowest false-allow rate); reject versions whose in-sample gain does not hold out.` : 'insufficient held-out data', versioned: true, selfApproved: false }, { basis: ['held-out metrics fixture'], requires: ['red-team', 'guardian', 'named-human-approval'] });
}

export async function example() { return { target: 'generator' }; }
