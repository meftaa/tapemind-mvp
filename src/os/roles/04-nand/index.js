// Role 4 — NAND Agent (P0, deterministic, sandbox). Compiles a reviewed tapemind-policy/1 into a
// NAND-only TAP-02 candidate, optimises it (NAND-only rebuild + dead-gate pruning) and re-checks both
// against the spec. Output is an untrusted candidate: the Verifier and Guardian still decide.
import { compilePolicy } from '../../circuit/compiler.js';
import { optimizeNetlist } from '../../circuit/optimize.js';
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { report, normalizePolicy, policyToSpec, toHex, fromHex, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.spec'); ctx.require('compute.compile'); ctx.require('compute.verify'); ctx.require('write.candidate');
  const p = normalizePolicy(input.policy);
  const spec = policyToSpec(p);
  if (Array.isArray(input.candidates)) return batch(input, p, spec, ctx);
  const bytes = input.netlistHex ? fromHex(input.netlistHex) : compilePolicy(p, input.options ?? {}).bytes;
  const nIn = spec.inputs.length;
  const nandOnly = bytes.length % 7 === 0 && [...Array(bytes.length / 7).keys()].every((k) => bytes[k * 7] === 0);
  if (!nandOnly) return report(ctx, 'nand-candidate', { status: 'REJECTED_NOT_NAND_ONLY', trusted: false });
  ctx.tick(2 ** nIn * 2);
  const before = evaluateCandidate(spec, bytes);
  const opt = input.optimize === false ? null : optimizeNetlist(bytes, nIn);
  const after = opt ? evaluateCandidate(spec, opt.bytes) : before;
  const chosen = opt && after.passed ? opt.bytes : bytes;
  ctx.log('nand_candidate', { netlistSha256: after.passed && opt ? opt.netlistSha256 : before.netlistSha256, before: before.nandCount, after: after.nandCount });
  return report(ctx, 'nand-candidate', {
    status: (opt ? after.passed : before.passed) ? 'CANDIDATE_PASSES_LOCAL_CHECK' : 'CANDIDATE_FAILS_LOCAL_CHECK',
    netlistHex: toHex(chosen), nIn, nOut: 1,
    before: { nandCount: before.nandCount, logicDepth: before.logicDepth, passed: before.passed },
    after: { nandCount: after.nandCount, logicDepth: after.logicDepth, passed: after.passed },
    optimizationRejected: Boolean(opt && !after.passed),
    trusted: false, verificationRequired: true, stage: 'SANDBOX CANDIDATE — NOT TAPED OUT',
  });
}

// Batch mode: optimise many untrusted candidates (e.g. the Architect's set). Each keeps its id; a candidate
// whose optimisation fails the local check keeps its original netlist; a non-NAND input is rejected.
async function batch(input, p, spec, ctx) {
  if (input.candidates.length > 100) throw new RangeError('at most 100 candidates per batch');
  const nIn = spec.inputs.length;
  const out = []; const rejected = [];
  for (const c of input.candidates) {
    ctx.tick(2 ** nIn * 2);
    let bytes;
    try { bytes = fromHex(c.netlistHex); } catch (e) { rejected.push({ id: String(c.id), reason: `hex: ${e.message}` }); continue; }
    const nandOnly = bytes.length > 0 && bytes.length % 7 === 0 && [...Array(bytes.length / 7).keys()].every((k) => bytes[k * 7] === 0);
    if (!nandOnly) { rejected.push({ id: String(c.id), reason: 'REJECTED_NOT_NAND_ONLY' }); continue; }
    const before = evaluateCandidate(spec, bytes);
    let opt = null;
    try { opt = optimizeNetlist(bytes, nIn); } catch { opt = null; }
    const after = opt ? evaluateCandidate(spec, opt.bytes) : before;
    const keep = opt && after.passed ? opt.bytes : bytes;
    out.push({ id: String(c.id), netlistHex: toHex(keep), before: { nandCount: before.nandCount, passed: before.passed }, after: { nandCount: after.nandCount, passed: after.passed }, optimizationRejected: Boolean(opt && !after.passed), trusted: false, verificationRequired: true });
  }
  ctx.log('nand_batch', { candidates: out.length, rejected: rejected.length });
  return report(ctx, 'nand-batch', { status: 'OPTIMISED_UNTRUSTED_CANDIDATES', candidates: out, rejected, trusted: false, stage: 'SANDBOX CANDIDATES — NOT TAPED OUT' });
}

export async function example() { return { policy: SPEND_CAP_POLICY }; }
