// Contract and behaviour tests for role 27 (shadow). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('shadow', [
  ["compares decisions in shadow and takes no action", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.actionsTaken, 0); assert.equal(r.compared, r.agree + r.disagreements.length); }]
]);
