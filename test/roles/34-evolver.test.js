// Contract and behaviour tests for role 34 (evolver). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('evolver', [
  ["proposes smaller passing versions and refuses to promote or deploy", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.proposals.length > 0); assert.equal(r.content.promotionRequested, false); const p = await run({ ...ex, promote: true }); assert.equal(p.content.refused, true); assert.equal(liveBlocked(sb, 'live.promote'), 1); }]
]);
