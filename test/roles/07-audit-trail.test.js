// Contract and behaviour tests for role 7 (audit-trail). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('audit-trail', [
  ["appends, verifies and exports a local hash-chained bundle", async ({ sb, run, example }) => { await run({ action: 'append', event: 'note', data: { x: 1 } }); const v = await run({ action: 'verify' }); assert.equal(v.chain.ok, true); const e = await run({ action: 'export' }); assert.equal(e.bundle.chain.ok, true); assert.equal(e.published, false); assert.match(e.bundle.publication, /NOT PUBLISHED/); }],
  ["publishing and on-chain recording are DISABLED", async ({ sb, run, example }) => { const p = await run({ action: 'publish' }); assert.equal(p.result.status, 'DISABLED'); await run({ action: 'record-onchain' }); assert.equal(liveBlocked(sb, 'live.publish'), 1); assert.equal(liveBlocked(sb, 'live.onchain_record'), 1); }]
]);
