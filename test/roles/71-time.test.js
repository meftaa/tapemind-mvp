// Contract and behaviour tests for role 71 (time). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('time', [
  ["checks freshness and expiry on the simulated clock", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.now, '2026-01-01T00:15:00.000Z'); assert.ok(['STALE', 'FRESH'].includes(r.freshness)); }]
]);
