// Contract and behaviour tests for role 9 (circuit-doctor). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('circuit-doctor', [
  ["diagnoses a broken circuit and proposes NEW untrusted repairs that pass", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.diagnosis.finding, 'BEHAVIOUR_MISMATCH'); assert.ok(r.content.repairs.length > 0); assert.ok(r.content.repairs.every((x) => x.trusted === false && x.verificationRequired)); const v = await sb.runtime.invoke('verifier', { policy: SPEND_CAP_POLICY, netlistHex: r.content.repairs[0].netlistHex }); assert.equal(v.verification.outcome, 'VERIFIED_AGAINST_SPEC'); }],
  ["a passing circuit gets no repair; malformed input is diagnosed, not crashed", async ({ sb, run, example }) => { const ok = await run({ policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate().netlistHex }); assert.equal(ok.content.diagnosis.finding, 'NO_FAULT_FOUND'); const m = await run({ policy: SPEND_CAP_POLICY, netlistHex: 'zz' }); assert.equal(m.content.diagnosis.finding, 'MALFORMED_OR_UNSUPPORTED'); }]
]);
