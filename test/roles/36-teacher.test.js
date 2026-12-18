// Contract and behaviour tests for role 36 (teacher). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('teacher', [
  ["makes training cards only from sourced lessons", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.cards.length > 0); assert.ok(r.content.rejected.some((x) => x.reason === 'no source')); }]
]);
