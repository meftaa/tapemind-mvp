// Contract and behaviour tests for role 62 (hunter). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('hunter', [
  ["lists bounties with scam signs and applies to nothing", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.items.some((i) => i.scamSigns.length > 0)); assert.equal(r.content.applied, false); assert.equal(r.content.signed, false); }]
]);
