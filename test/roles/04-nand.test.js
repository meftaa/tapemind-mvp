// Contract and behaviour tests for role 4 (nand). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('nand', [
  ["produces a NAND-only candidate that passes the local check and rejects non-NAND input", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.status, 'CANDIDATE_PASSES_LOCAL_CHECK'); assert.equal(r.trusted, false); const nonNand = await run({ ...ex, netlistHex: '0x01000002000003' }); assert.equal(nonNand.status, 'REJECTED_NOT_NAND_ONLY'); }],
  ["batch mode optimises many candidates without trusting any", async ({ sb, run, example }) => { const a = await sb.runtime.invoke('architect', { policy: SPEND_CAP_POLICY, draft: true, maxVariants: 12 }); const r = await run({ policy: SPEND_CAP_POLICY, candidates: a.candidates }); assert.equal(r.candidates.length, a.candidates.length); assert.ok(r.candidates.every((c) => c.trusted === false && c.after.passed)); }]
]);
