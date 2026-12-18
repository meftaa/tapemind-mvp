// Contract and behaviour tests for role 35 (rsi). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('rsi', [
  ["assesses on held-out data, never self-approves, cannot touch protected components", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.selfApproved, false); const prot = await run({ target: 'guardian' }); assert.equal(prot.content.refused, true); const ap = await run({ ...ex, apply: true }); assert.equal(ap.content.refused, true); assert.equal(liveBlocked(sb, 'live.deploy'), 1); }]
]);
