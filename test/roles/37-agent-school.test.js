// Contract and behaviour tests for role 37 (agent-school). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('agent-school', [
  ["tests roles on fixed tasks and grants no permissions", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.grantsPermissions, false); assert.ok(r.results.length > 0); }]
]);
