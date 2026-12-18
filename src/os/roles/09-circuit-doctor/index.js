// Role 9 — Circuit Doctor (P1, LLM-assisted -> deterministic template proposer, sandbox). Diagnoses a
// failing or malformed candidate (decode error, counterexamples) and proposes repair candidates by
// recompiling the reviewed policy with other construction choices. Each repair is a NEW UNTRUSTED
// candidate that must pass the Verifier, Arena and Guardian from scratch.
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { compilePolicy, variantOptionSets } from '../../circuit/compiler.js';
import { propose, normalizePolicy, policyToSpec, fromHex, toHex, SPEND_CAP_POLICY, unpack } from './lib.js';

export async function run(input, ctx) {
  ctx.require('read.spec'); ctx.require('read.netlist'); ctx.require('compute.verify'); ctx.require('compute.compile');
  const p = normalizePolicy(input.policy);
  const spec = policyToSpec(p);
  let bytes = null; let decodeError = null;
  try { bytes = fromHex(input.netlistHex); } catch (e) { decodeError = e.message; }
  const res = bytes ? evaluateCandidate(spec, bytes) : { passed: false, error: `hex: ${decodeError}` };
  ctx.tick(2 ** spec.inputs.length * 4);
  const diagnosis = res.passed ? { finding: 'NO_FAULT_FOUND', detail: 'Candidate already passes the full local check; no repair proposed.' }
    : res.error ? { finding: 'MALFORMED_OR_UNSUPPORTED', detail: res.error }
      : { finding: 'BEHAVIOUR_MISMATCH', detail: `${res.mismatches} of ${res.total} inputs differ from the spec.`, firstCounterexample: { ...res.firstCounterexample, values: unpack(p, res.firstCounterexample.input) } };
  const repairs = [];
  if (!res.passed) {
    for (const opts of variantOptionSets(p.rules.filter((r) => r.flag === undefined).length || 1, input.maxRepairs ?? 3)) {
      const c = compilePolicy(p, opts);
      const check = evaluateCandidate(spec, c.bytes);
      repairs.push({ netlistHex: toHex(c.bytes), netlistSha256: c.netlistSha256, options: opts, sandboxCheck: check.passed ? 'PASSED_FULL_LOCAL_CHECK' : 'FAILED_CLOSED', trusted: false, verificationRequired: true });
    }
  }
  ctx.log('doctor_diagnosis', { finding: diagnosis.finding, repairs: repairs.length });
  return propose(ctx, 'circuit-repair', { diagnosis, repairs, note: 'Repairs are new, untrusted candidates. They do not modify the diagnosed circuit and must be verified from scratch.' }, { basis: ['exhaustive local check'], requires: ['verifier', 'arena', 'guardian', 'named-human-approval'] });
}

export async function example() {
  const c = compilePolicy(SPEND_CAP_POLICY, {});
  const broken = Uint8Array.from(c.bytes); broken[broken.length - 1] = 2; // rewire the output gate
  return { policy: SPEND_CAP_POLICY, netlistHex: toHex(broken) };
}
