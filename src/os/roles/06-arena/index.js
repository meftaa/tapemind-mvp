// Role 6 — Arena (P0, deterministic, sandbox). Boundary, adversarial and exhaustive comparison of
// candidates against one spec. Correctness first; failing candidates fail closed and are never ranked.
// For the owner-accepted Gate 2 scope (4-bit amount <= cap) it also runs the existing accepted Arena
// (src/arena/arena.js) unchanged. Advisory only: nothing is selected, promoted or taped out.
import { runSandboxArena } from '../../circuit/sandbox-arena.js';
import { boundaryCases, checkDomain, evalPacked, packValues } from '../../circuit/policy.js';
import { load, evalComb } from '../../../core/tap02.js';
import { runArena, makeArenaCandidate } from '../../../arena/arena.js';
import { specHash, normalizeSpec } from '../../../core/spec.js';
import { readFileSync } from 'node:fs';
import { report, normalizePolicy, policyToSpec, policyHash, fromHex, SPEND_CAP_POLICY, exampleCandidate } from '../_shared.js';

// The owner-accepted Gate 2 scope is the 4-bit amount <= cap policy. A policy is in that scope when it
// has the same 8 input bits and the same decision on every one of the 256 inputs (names/notes may differ).
export function sameAsAcceptedScope(p) {
  const a = policyToSpec(p); const b = policyToSpec(SPEND_CAP_POLICY);
  if (a.inputs.length !== b.inputs.length || a.outputs.length !== b.outputs.length) return false;
  for (let x = 0; x < 2 ** b.inputs.length; x++) if (evalPacked(p, x) !== evalPacked(SPEND_CAP_POLICY, x)) return false;
  return true;
}

export async function run(input, ctx) {
  ctx.require('read.spec'); ctx.require('compute.simulate'); ctx.require('compute.verify');
  const p = normalizePolicy(input.policy);
  const spec = policyToSpec(p);
  const cands = (input.candidates ?? []).map((c) => ({ id: c.id, bytes: fromHex(c.netlistHex) }));
  ctx.tick(cands.length * 2 ** spec.inputs.length);
  const boundary = boundaryCases(p);
  const boundaryResults = cands.map((c) => {
    let bad = 0;
    try { const circ = load(c.bytes, spec.inputs.length, 1); for (const v of boundary) if (Number(evalComb(circ, packValues(p, v))) !== evalPacked(p, packValues(p, v))) bad++; } catch { bad = -1; }
    return { id: String(c.id), boundaryCases: boundary.length, boundaryFailures: bad };
  });
  const adversarial = [{ amount: 16, cap: 15 }, { amount: -1, cap: 3 }, { amount: 2.5, cap: 3 }, { amount: null, cap: 3 }].map((v) => ({ input: v, guard: checkDomain(p, v).ok ? 'ACCEPTED' : 'REJECTED_BEFORE_EVALUATION' }));
  const arena = runSandboxArena(spec, cands);
  let gate2 = null;
  if (sameAsAcceptedScope(p) && cands.length >= 2 && cands.length <= 16) {
    const accepted = JSON.parse(readFileSync(new URL('../../../../examples/specs/spend-cap.json', import.meta.url), 'utf8'));
    const sh = await specHash(normalizeSpec(accepted).spec);
    const files = [];
    for (const c of cands) files.push(await makeArenaCandidate({ id: String(c.id), specSha256: sh, netlistBytes: c.bytes }));
    const r = await runArena(accepted, files);
    gate2 = { scope: 'owner-accepted Gate 2: 4-bit amount <= cap, local Arena', status: r.status, reportSha256: r.reportSha256, selected: r.selected, promoted: r.promoted };
  }
  ctx.log('arena', { passed: arena.passed, failed: arena.failed, advisoryPick: arena.advisoryPick, gate2: gate2?.status ?? null });
  return report(ctx, 'arena', { arena, boundaryResults, adversarialDomainGuard: adversarial, acceptedGate2Arena: gate2, advisoryOnly: true, promoted: false, tapedOut: false });
}

export async function example() {
  const a = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'borrow-ripple' });
  const b = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'mux-chain' });
  return { policy: SPEND_CAP_POLICY, candidates: [{ id: 'borrow-ripple', netlistHex: a.netlistHex }, { id: 'mux-chain', netlistHex: b.netlistHex }] };
}
