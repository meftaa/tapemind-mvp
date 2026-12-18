// Contract and behaviour tests for role 40 (prophet). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('prophet', [
  ["gives a labelled estimate with a range that may not authorize anything", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.isFact, false); assert.equal(r.content.mayAuthorize, false); assert.ok(r.content.range95[0] <= r.content.pointEstimate && r.content.pointEstimate <= r.content.range95[1]); }]
]);
