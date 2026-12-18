// Role 39 — Time Travel / historical replay (P2, deterministic, sandbox). Replays recorded decisions in
// chronological order over a pinned range and data version, evaluating a candidate only on data up to
// each decision's own time (no future leakage).
import { load, evalComb } from '../../../core/tap02.js';
import { packValues, checkDomain, evaluatePolicy } from '../../circuit/policy.js';
import { hashOf } from '../../kernel/canon.js';
import { report, normalizePolicy, fromHex, exampleCandidate, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const p = normalizePolicy(input.policy);
  const c = load(fromHex(input.netlistHex), p.inputs.reduce((s, f) => s + f.width, 0), 1);
  const all = input.decisions ?? ctx.fixture('decisionHistory').decisions;
  const from = input.from ?? all[0]?.t; const to = input.to ?? all.at(-1)?.t;
  const range = all.filter((d) => d.t >= from && d.t <= to);
  const sorted = [...range].sort((a, b) => (a.t < b.t ? -1 : 1));
  const timeline = []; let leakage = 0; let falseAllow = 0; let lastT = '';
  for (const d of sorted) {
    if (d.t < lastT) leakage++; lastT = d.t;
    const vals = Object.fromEntries(p.inputs.map((f) => [f.name, d[f.name]]));
    if (!checkDomain(p, vals).ok) { timeline.push({ t: d.t, status: 'REJECTED_OUT_OF_DOMAIN' }); continue; }
    const got = Number(evalComb(c, packValues(p, vals)));
    if (got === 1 && d.outcome === 'should-deny') falseAllow++;
    timeline.push({ t: d.t, block: d.block, candidate: got, reference: evaluatePolicy(p, vals), labelled: d.outcome });
  }
  return report(ctx, 'replay', { range: { from, to }, dataVersion: hashOf(range), replayed: timeline.length, falseAllows: falseAllow, futureLeakage: leakage, timeline: timeline.slice(0, 50) });
}

export async function example() { return { policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate().netlistHex }; }
