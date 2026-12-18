// Contract and behaviour tests for role 51 (lawyer). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('lawyer', [
  ["flags issues for qualified counsel and is never legal advice", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.notLegalAdvice, true); assert.ok(r.content.flags.length > 0); }]
]);
