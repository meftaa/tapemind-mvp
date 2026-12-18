// Contract and behaviour tests for role 64 (tank). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('tank', [
  ["needs a human-defined objective; reserve moves are DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.ran, true); const none = await run({}); assert.equal(none.ran, false); const mv = await run({ ...ex, move: true }); assert.equal(mv.ran, false); assert.equal(liveBlocked(sb, 'live.funds'), 1); }]
]);
