// Contract and behaviour tests for role 58 (doctor). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('doctor', [
  ["reports runtime health from counters and the evidence chain", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.evidenceChain, true); assert.ok(['OK', 'ATTENTION', 'WARNING'].includes(r.health)); }]
]);
