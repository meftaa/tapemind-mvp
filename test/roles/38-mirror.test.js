// Contract and behaviour tests for role 38 (mirror). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('mirror', [
  ["needs consent and strips personal fields", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.personalFieldsStripped.includes('email')); const no = await run({ ...ex, consent: false }); assert.equal(no.content.refused, true); }]
]);
