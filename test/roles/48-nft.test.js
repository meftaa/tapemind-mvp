// Contract and behaviour tests for role 48 (nft). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('nft', [
  ["checks claimed circuit behaviour; buying and selling are DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.listings.some((l) => l.behaviour === 'DOES_NOT_MATCH_CLAIM')); assert.ok(r.listings.some((l) => l.behaviour === 'MATCHES_CLAIM')); await run({ buy: 'nft-1' }); assert.equal(liveBlocked(sb, 'live.trade'), 1); }]
]);
