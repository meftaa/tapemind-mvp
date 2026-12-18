// Contract and behaviour tests for role 10 (mutation-lab). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('mutation-lab', [
  ["mutations and crossover make new untrusted children; the parent is never edited", async ({ sb, run, example }) => { const c = exampleCandidate(); const d = exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'mux-chain' }); const r = await run({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, partnerHex: d.netlistHex, seed: 3 }); assert.equal(r.inPlaceEdit, false); assert.ok(r.children.some((x) => x.kind === 'crossover')); assert.ok(r.children.every((x) => x.trusted === false)); assert.equal(r.parent.netlistSha256, c.netlistSha256); }]
]);
