// Role 34 — Evolver (P2, LLM-assisted -> deterministic proposer, sandbox, Gate 5 proposal-only). Learns
// from recorded outcomes and proposes new candidate versions (e.g. a smaller passing variant). It can
// never approve, promote or deploy: those requests are modelled and DISABLED.
import { compilePolicy, variantOptionSets } from '../../circuit/compiler.js';
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { propose, normalizePolicy, policyToSpec, toHex, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.compile'); ctx.require('compute.simulate');
  if (input.promote || input.deploy) { const l = ctx.live(input.deploy ? 'live.deploy' : 'live.promote', {}); return propose(ctx, 'evolution', { refused: true, result: l, reason: 'The Evolver proposes only; it never promotes or deploys.' }, { requires: ['guardian', 'named-human-approval'] }); }
  const p = normalizePolicy(input.policy); const spec = policyToSpec(p);
  const current = input.currentNandCount ?? Infinity;
  const outcomes = input.outcomes ?? [];
  const best = [];
  let searched = 0;
  for (const o of variantOptionSets(p.rules.filter((r) => r.flag === undefined).length || 1, input.budget ?? 24)) {
    ctx.tick(2 ** spec.inputs.length);
    searched++; const c = compilePolicy(p, o); const r = evaluateCandidate(spec, c.bytes);
    if (r.passed && r.nandCount < current) best.push({ netlistHex: toHex(c.bytes), netlistSha256: c.netlistSha256, nandCount: r.nandCount, logicDepth: r.logicDepth, options: o });
  }
  best.sort((a, b) => a.nandCount - b.nandCount || a.logicDepth - b.logicDepth);
  const lessons = [
    ...outcomes.filter((o) => o.outcome === 'should-deny' && o.allowed).map((o) => `false allow at ${JSON.stringify(o.values ?? {})}: add a regression test`),
    ...outcomes.filter((o) => o.kind === 'counterexample').map((o) => `candidate ${String(o.candidate).slice(0, 60)} failed closed${o.values ? ` at input ${o.values.input} (expected ${o.values.expected}, got ${o.values.actual})` : o.error ? ` (${String(o.error).slice(0, 80)})` : ''}: keep this input as a regression case`),
  ];
  const finding = best.length ? 'SMALLER_PASSING_VARIANT_PROPOSED' : 'NO_SMALLER_PASSING_VARIANT_IN_BUDGET';
  return propose(ctx, 'evolution', { proposals: best.slice(0, 3), lessons, finding, searched, promotionRequested: false }, { basis: ['bounded variant search', 'recorded outcomes'], requires: ['arena', 'verifier', 'guardian', 'named-human-approval'] });
}

export async function example() { return { policy: SPEND_CAP_POLICY, currentNandCount: 40 }; }
