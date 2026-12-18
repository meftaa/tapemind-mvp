// Contract and behaviour tests for role 39 (time-travel). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('time-travel', [
  ["replays history in order with no future leakage", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.futureLeakage, 0); assert.ok(r.replayed > 0); }]
]);
