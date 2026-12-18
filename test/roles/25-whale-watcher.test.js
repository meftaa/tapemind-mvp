// Contract and behaviour tests for role 25 (whale-watcher). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('whale-watcher', [
  ["observes large simulated transfers and never gives trade instructions", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.alerts.length > 0); assert.deepEqual(r.tradeInstructions, []); }]
]);
