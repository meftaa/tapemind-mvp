// Contract and behaviour tests for role 42 (fusion). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('fusion', [
  ["blocks a fusion when any hard invariant fails instead of averaging", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.result, 'BLOCKED'); assert.equal(r.averaged, false); }]
]);
