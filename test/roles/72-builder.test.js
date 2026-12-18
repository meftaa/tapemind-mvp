// Contract and behaviour tests for role 72 (builder). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('builder', [
  ["drafts adapter code that rejects out-of-range inputs; deploy is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.deployed, false); assert.match(r.content.source, /RangeError/); const d = await run({ deploy: true }); assert.equal(d.content.refused, true); assert.equal(liveBlocked(sb, 'live.deploy'), 1); }]
]);
