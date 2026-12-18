// Contract and behaviour tests for role 61 (farmer). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('farmer', [
  ["researches yields, flags unsustainable APR and never deposits", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.content.pools.some((p) => p.flags.some((f) => /APR above 100%/.test(f)))); assert.equal(r.content.promisesReturns, false); await run({ deposit: 1 }); assert.equal(liveBlocked(sb, 'live.funds'), 1); }]
]);
