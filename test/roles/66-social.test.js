// Contract and behaviour tests for role 66 (social). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('social', [
  ["drafts a cited post and never publishes", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.posted, false); await run({ post: true }); assert.equal(liveBlocked(sb, 'live.publish'), 1); }]
]);
