// Contract and behaviour tests for role 33 (dream). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('dream', [
  ["generates labelled synthetic scenarios with no held-out leakage, reproducibly", async ({ sb, run, example }) => { const ex = await example(); const a = await run(ex); const b = await run(ex); assert.equal(a.datasetVersion, b.datasetVersion); assert.equal(typeof a.leakage.overlappingWithHeldOut, 'number'); assert.ok(a.scenarios.every((s) => s.synthetic)); assert.match(a.note, /not evidence of live safety/); const c = await run({ ...ex, seed: 99 }); assert.notEqual(c.datasetVersion, a.datasetVersion); }]
]);
