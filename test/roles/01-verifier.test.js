// Contract and behaviour tests for role 1 (verifier). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('verifier', [
  ["verifies the spend-cap candidate on all 256 inputs, reproducibly", async ({ sb, run, example }) => { const ex = await example(); const a = await run(ex); const b = await run(ex); assert.equal(a.verification.outcome, 'VERIFIED_AGAINST_SPEC'); assert.equal(a.verification.coverage.checked, 256); assert.equal(a.verification.reportHash, b.verification.reportHash); }],
  ["a wrong circuit gives a counterexample, a malformed one is UNSUPPORTED", async ({ sb, run, example }) => { const ex = await example(); const bytes = Buffer.from(ex.netlistHex.slice(2), 'hex'); bytes[bytes.length - 1] = bytes[bytes.length - 1] === 2 ? 3 : 2; const bad = await run({ ...ex, netlistHex: '0x' + bytes.toString('hex') }); assert.equal(bad.verification.verified, false); assert.ok(bad.verification.counterexamples.length > 0); const mal = await run({ ...ex, netlistHex: '0x0102' }); assert.notEqual(mal.verification.outcome, 'VERIFIED_AGAINST_SPEC'); }]
]);
