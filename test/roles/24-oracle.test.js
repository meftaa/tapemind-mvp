// Contract and behaviour tests for role 24 (oracle). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('oracle', [
  ["needs a quorum of fresh reports, drops stale outliers; a live feed is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.status, 'OK'); assert.ok(r.excluded.some((x) => x.source === 'sim-feed-d')); const q = await run({ ...ex, quorum: 9 }); assert.notEqual(q.status, 'OK'); await run({ ...ex, live: true }); assert.equal(liveBlocked(sb, 'live.network'), 1); }]
]);
