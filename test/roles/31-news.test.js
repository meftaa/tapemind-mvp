// Contract and behaviour tests for role 31 (news). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('news', [
  ["summarises news, flags prompt injection and triggers no action", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.flagged.includes('n2')); assert.deepEqual(r.content.actionsTriggered, []); }]
]);
