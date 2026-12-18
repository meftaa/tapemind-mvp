// Contract and behaviour tests for role 19 (infinity). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('infinity', [
  ["bounded recurring jobs only; unbounded jobs are refused", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.accepted, true); assert.ok(r.plannedRuns <= 1000); const bad = await run({ job: { name: 'forever', everyMs: 1 } }); assert.equal(bad.accepted, false); }]
]);
