// Contract and behaviour tests for role 55 (backup). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('backup', [
  ["backs up evidence, tests restore and raises an alert on corruption", async ({ sb, run, example }) => { await sb.runtime.invoke('brain', { goal: 'allow payment at most cap' }); const r = await run({}); assert.equal(r.restoreTest.ok, true); const c = await run({ simulateCorruption: true }); assert.equal(c.corruptionAlert, true); assert.equal(c.stored, false); }],
  ["refuses to store a snapshot that contains a secret", async ({ sb, run, example }) => { const r = await run({ extra: { note: '-----BEGIN PRIVATE KEY-----abc' } }); assert.ok(r.secretScan.length > 0); assert.equal(r.stored, false); }]
]);
