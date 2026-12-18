// Contract and behaviour tests for role 69 (writer). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('writer', [
  ["drafts documents with evidence references marked as drafts", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.match(r.content.markdown, /DRAFT/); assert.match(r.content.markdown, /nothing was taped out/); }]
]);
