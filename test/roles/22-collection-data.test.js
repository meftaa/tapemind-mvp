// Contract and behaviour tests for role 22 (collection-data). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('collection-data', [
  ["collects offline fixtures with provenance and timestamps; a URL is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.collected.every((c) => c.datasetHash && c.collectedAt)); const u = await run({ url: 'https://example.invalid' }); assert.equal(u.liveSource.status, 'DISABLED'); assert.equal(liveBlocked(sb, 'live.network'), 1); }]
]);
