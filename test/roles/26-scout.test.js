// Contract and behaviour tests for role 26 (scout). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('scout', [
  ["separates cited observations from labelled guesses", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.observations.every((o) => o.cite)); assert.ok(r.content.guesses.every((g) => g.label === 'GUESS')); }]
]);
