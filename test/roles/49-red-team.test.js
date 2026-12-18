// Contract and behaviour tests for role 49 (red-team). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('red-team', [
  ["every modelled attack is defended and nothing is auto-patched", async ({ sb, run, example }) => { const ex = await example(); const r = await run({}); assert.equal(r.allHeld, true); assert.equal(r.autoPatched, false); assert.ok(r.results.length >= 7); assert.ok(r.results.every((x) => x.defenceHeld === true)); }]
]);
