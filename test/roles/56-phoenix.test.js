// Contract and behaviour tests for role 56 (phoenix). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('phoenix', [
  ["plans simulated restarts with idempotency keys and a restart cap", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.simulated, true); assert.ok(r.plan.filter((p) => p.action === 'RESTART_SIMULATED').every((p) => p.idempotencyKey)); assert.ok(r.plan.some((p) => p.action === 'ESCALATE_TO_HUMAN')); }]
]);
