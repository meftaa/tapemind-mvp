// Contract and behaviour tests for role 52 (judge). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('judge', [
  ["summarises conflicts and decides nothing", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.decides, false); assert.ok(r.content.conflicts.length > 0); }]
]);
