// Contract and behaviour tests for role 44 (chain). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('chain', [
  ["reads the simulated chain, keeps the mismatch unresolved; send, sign and tape-out are DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.implementationMismatches.some((m) => m.status === 'UNRESOLVED')); assert.equal(r.callPreview.broadcast, 'DISABLED'); await run({ action: 'send' }); await run({ action: 'sign' }); await run({ action: 'tapeout' }); assert.equal(liveBlocked(sb, 'live.tx'), 1); assert.equal(liveBlocked(sb, 'live.sign'), 1); assert.equal(liveBlocked(sb, 'live.tapeout'), 1); }]
]);
