// Role 27 — Shadow (P2, deterministic, read-only). Runs a candidate beside the active policy on recorded
// decisions without acting, and reports disagreements, false allows and false denies.
import { load, evalComb } from '../../../core/tap02.js';
import { packValues, evaluatePolicy, checkDomain } from '../../circuit/policy.js';
import { report, normalizePolicy, fromHex, exampleCandidate, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const p = normalizePolicy(input.policy);
  const c = load(fromHex(input.netlistHex), p.inputs.reduce((s, f) => s + f.width, 0), 1);
  const decisions = input.decisions ?? ctx.fixture('decisionHistory').decisions;
  let agree = 0; const disagreements = []; let rejected = 0;
  for (const d of decisions) {
    const vals = Object.fromEntries(p.inputs.map((f) => [f.name, d[f.name]]));
    if (!checkDomain(p, vals).ok) { rejected++; continue; }
    const active = evaluatePolicy(p, vals); const cand = Number(evalComb(c, packValues(p, vals)));
    if (active === cand) agree++; else disagreements.push({ t: d.t, values: vals, active, candidate: cand, kind: cand ? 'false-allow' : 'false-deny' });
  }
  ctx.log('shadow', { agree, disagreements: disagreements.length });
  return report(ctx, 'shadow', { compared: agree + disagreements.length, agree, disagreements, rejectedOutOfDomain: rejected, actionsTaken: 0 });
}

export async function example() { return { policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate().netlistHex }; }
