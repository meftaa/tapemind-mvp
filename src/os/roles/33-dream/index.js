// Role 33 — Dream (P2, deterministic, sandbox, offline). Generates synthetic scenarios from a seed with a
// recorded dataset version and checks for leakage against held-out data. Synthetic success is never
// evidence of live safety.
import { prng, hashOf } from '../../kernel/canon.js';
import { report, normalizePolicy, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const p = normalizePolicy(input.policy);
  const n = Math.min(input.count ?? 50, 5000);
  const rnd = prng(input.seed ?? 7);
  const scenarios = Array.from({ length: n }, (_, i) => ({ id: `syn-${i}`, ...Object.fromEntries(p.inputs.map((f) => [f.name, Math.floor(rnd() * 2 ** f.width)])), synthetic: true }));
  const heldOut = input.heldOut ?? ctx.fixture('decisionHistory').decisions.map((d) => ({ amount: d.amount, cap: d.cap }));
  const key = (s) => p.inputs.map((f) => s[f.name]).join(',');
  const heldKeys = new Set(heldOut.map(key));
  const leaked = scenarios.filter((s) => heldKeys.has(key(s))).length;
  const datasetVersion = hashOf({ seed: input.seed ?? 7, n, policy: p.name });
  ctx.log('dream', { datasetVersion, n, leaked });
  return report(ctx, 'dream', { datasetVersion, scenarios: scenarios.slice(0, input.returnAll ? n : 20), count: n, leakage: { overlappingWithHeldOut: leaked, policy: leaked ? 'overlapping scenarios must be excluded from evaluation' : 'none found' }, note: 'Synthetic scenarios: success here is not evidence of live safety.' });
}

export async function example() { return { policy: SPEND_CAP_POLICY, count: 20 }; }
