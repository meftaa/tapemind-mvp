// Contract and behaviour tests for role 20 (soldier). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('soldier', [
  ["does only allow-listed actions within a resource cap", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.done, true); const n = await run({ ...ex, task: { action: 'delete-everything', args: [] } }); assert.equal(n.done, false); const big = await run({ ...ex, maxItems: 2 }); assert.equal(big.done, false); }]
]);
