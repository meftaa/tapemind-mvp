// Contract and behaviour tests for role 18 (queen). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('queen', [
  ["proposes a gated roadmap and rejects objectives that break hard constraints", async ({ sb, run, example }) => { const r = await run({ objectives: ['Ship the verifier', 'Enable autonomous trading with live funds'] }); const bad = r.content.roadmap.find((o) => /autonomous/.test(o.objective)); assert.equal(bad.status, 'REJECTED'); assert.ok(bad.brokenConstraints.length > 0); }]
]);
