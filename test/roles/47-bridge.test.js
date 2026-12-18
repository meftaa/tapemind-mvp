// Contract and behaviour tests for role 47 (bridge). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('bridge', [
  ["simulates lock, wait and release or refund; a live bridge is DISABLED", async ({ sb, run, example }) => { const ok = await run({ amount: 5, confirmations: 12, from: 'sim:treasury' }); assert.ok(ok.states.includes('RELEASED_ON_DESTINATION')); const ref = await run({ amount: 5, confirmations: 2, from: 'sim:treasury' }); assert.ok(ref.states.includes('REFUNDED')); await run({ live: true }); assert.equal(liveBlocked(sb, 'live.bridge'), 1); }]
]);
