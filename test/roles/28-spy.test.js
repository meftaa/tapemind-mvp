// Contract and behaviour tests for role 28 (spy). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('spy', [
  ["uses only public licensed documents; private ones are refused", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.refused.some((d) => d.id === 'd3')); assert.ok(r.content.used.every((d) => d.license)); }]
]);
