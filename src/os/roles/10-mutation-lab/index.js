// Role 10 — Mutation Lab (P2, deterministic, sandbox). Controlled small edits (and breeding by
// crossover) that create NEW UNTRUSTED versions with exact gate diffs and the measured change in
// behaviour and size. A stored or live circuit is never edited in place.
import { mutate, crossover, MUTATIONS } from '../../circuit/genetics.js';
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { report, normalizePolicy, policyToSpec, fromHex, toHex, exampleCandidate, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.netlist'); ctx.require('compute.simulate');
  const p = normalizePolicy(input.policy); const spec = policyToSpec(p); const nIn = spec.inputs.length;
  const parent = fromHex(input.netlistHex);
  const before = evaluateCandidate(spec, parent);
  const children = [];
  const ops = input.ops ?? MUTATIONS;
  for (const [i, op] of ops.entries()) {
    ctx.tick(2 ** nIn);
    const m = mutate(parent, nIn, { op, seed: (input.seed ?? 1) + i });
    const r = evaluateCandidate(spec, m.bytes);
    children.push({ kind: 'mutation', op, seed: m.seed, netlistHex: toHex(m.bytes), netlistSha256: m.netlistSha256, parentSha256: m.parentSha256, diff: m.diff, behaviourChange: { mismatchesBefore: before.mismatches, mismatchesAfter: r.mismatches ?? null, passed: r.passed }, sizeChange: (r.nandCount ?? 0) - (before.nandCount ?? 0), trusted: false, verificationRequired: true });
  }
  if (input.partnerHex) {
    const x = crossover(parent, fromHex(input.partnerHex), nIn, { seed: input.seed ?? 1 });
    const r = evaluateCandidate(spec, x.bytes);
    children.push({ kind: 'crossover', cut: x.cut, netlistHex: toHex(x.bytes), netlistSha256: x.netlistSha256, parents: x.parents, behaviourChange: { passed: r.passed, mismatchesAfter: r.mismatches ?? null }, trusted: false, verificationRequired: true });
  }
  ctx.log('mutations', { parent: before.netlistSha256, children: children.length });
  return report(ctx, 'mutation-lab', { parent: { netlistSha256: before.netlistSha256, passed: before.passed, nandCount: before.nandCount }, children, inPlaceEdit: false });
}

export async function example() { const a = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'borrow-ripple' }); const b = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'mux-chain' }); return { policy: SPEND_CAP_POLICY, netlistHex: a.netlistHex, partnerHex: b.netlistHex, ops: ['swap-operands', 'insert-double-not'] }; }
