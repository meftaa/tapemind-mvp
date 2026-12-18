// Contract and behaviour tests for role 21 (wizard). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('wizard', [
  ["suggests construction approaches as untrusted proposals", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.ideas.length > 0); assert.equal(r.trusted, false); }]
]);
