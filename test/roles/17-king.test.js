// Contract and behaviour tests for role 17 (king). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('king', [
  ["explains the authority chain and refuses any approval or override", async ({ sb, run, example }) => { const r = await run({ request: 'approve release now' }); assert.equal(r.refused, true); const e = await run({ request: 'explain who decides releases' }); assert.equal(e.refused, false); assert.ok(e.chain.length > 0); }]
]);
