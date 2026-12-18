// Contract and behaviour tests for role 65 (game). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('game', [
  ["solves a sandbox level and has no wallet or prize access", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.walletAccess, false); assert.ok(r.content.shortestPath > 0); const p = await run({ prize: 10 }); assert.equal(p.content.refused, true); }]
]);
