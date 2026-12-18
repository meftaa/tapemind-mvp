// Contract and behaviour tests for role 11 (dna-bank). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('dna-bank', [
  ["stores DNA only with licence and provenance, and keeps lineage", async ({ sb, run, example }) => { const c = exampleCandidate(); const no = await run({ action: 'store', netlistHex: c.netlistHex, nIn: 8 }); assert.equal(no.stored, false); const a = await run({ action: 'store', netlistHex: c.netlistHex, nIn: 8, license: 'MIT', provenance: 'test' }); assert.equal(a.stored, true); const d = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'mux-chain' }); const b = await run({ action: 'store', netlistHex: d.netlistHex, nIn: 8, license: 'MIT', provenance: 'test', parents: [c.netlistSha256] }); const l = await run({ action: 'lineage', dnaId: b.record.dnaId }); assert.equal(l.lineage.length, 2); const list = await run({ action: 'list' }); assert.ok(list.records.every((r) => r.trusted === false)); }]
]);
