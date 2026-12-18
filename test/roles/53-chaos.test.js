// Contract and behaviour tests for role 53 (chaos). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('chaos', [
  ["injected sandbox faults all fail closed", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.allFailedClosed, true); assert.equal(r.scope, 'sandbox components only'); }]
]);
