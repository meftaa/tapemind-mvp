// Contract and behaviour tests for role 30 (ghost). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('ghost', [
  ["runs only visible, cancellable background jobs", async ({ sb, run, example }) => { const r = await run({ jobs: [{ name: 'a', steps: 5 }, { name: 'b', steps: 9, cancelAt: 3 }, { name: 'c', hidden: true }] }); assert.deepEqual(r.results.map((x) => x.status), ['COMPLETED', 'CANCELLED', 'REFUSED_HIDDEN']); assert.equal(r.visible, true); }]
]);
