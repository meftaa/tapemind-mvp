// Contract and behaviour tests for role 68 (artist). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('artist', [
  ["draws a labelled chart that is not an official mark", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.match(r.content.svg, /^<svg/); assert.match(r.content.label, /not an official mark/); }]
]);
