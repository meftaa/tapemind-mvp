// Contract and behaviour tests for role 14 (brain). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('brain', [
  ["plans the bounded lifecycle with human approval steps and no live step", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); const ids = r.content.tasks.map((t) => t.id); assert.deepEqual(ids.slice(0, 3), ['translate', 'policy-approval', 'candidates']); assert.equal(r.content.tasks.find((t) => t.id === 'policy-approval').role, 'HUMAN'); assert.match(r.content.liveSteps, /disabled/); const big = await run({ goal: 'x', maxVariants: 1000 }); assert.equal(big.content.tasks.find((t) => t.id === 'candidates').maxVariants, 100); }]
]);
