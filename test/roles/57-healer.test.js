// Contract and behaviour tests for role 57 (healer). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('healer', [
  ["outlines a patch for a named component and never applies it", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.applied, false); }]
]);
