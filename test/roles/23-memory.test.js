// Contract and behaviour tests for role 23 (memory). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('memory', [
  ["refuses sourceless memory and marks stale records", async ({ sb, run, example }) => { const no = await run({ action: 'store', record: { key: 'k', value: 1 } }); assert.equal(no.stored, false); await run({ action: 'store', record: { key: 'k', value: 1, source: 'test', validUntil: '2026-01-01T00:20:00.000Z' } }); const now = await run({ action: 'retrieve', query: 'k' }); assert.equal(now.results[0].freshness, 'CURRENT'); sb.clock.advance(3600_000); const later = await run({ action: 'retrieve', query: 'k' }); assert.equal(later.results[0].freshness, 'STALE'); }]
]);
