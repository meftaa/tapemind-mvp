// Contract and behaviour tests for role 32 (weather). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('weather', [
  ["reports UNKNOWN when sources disagree; a live feed is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.status, 'UNKNOWN'); assert.equal(r.synthetic, true); await run({ ...ex, live: true }); assert.equal(liveBlocked(sb, 'live.network'), 1); }]
]);
