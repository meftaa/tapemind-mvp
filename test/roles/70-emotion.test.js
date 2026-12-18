// Contract and behaviour tests for role 70 (emotion). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('emotion', [
  ["produces a cautious sentiment series that is not a decision input", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.decisionInput, false); const u = await run({ useForDecision: true }); assert.equal(u.content.refused, true); }]
]);
