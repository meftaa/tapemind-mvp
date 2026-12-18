// Contract and behaviour tests for role 46 (gas-fee). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('gas-fee', [
  ["may change fee fields only", async ({ sb, run, example }) => { const ex = await example(); const r = await run({ preview: { to: 'sim:x', value: 0, data: '0x' } }); assert.deepEqual(r.unchangedFields.sort(), ['data', 'to', 'value']); const bad = await run({ change: { to: 'sim:evil' } }); assert.equal(bad.refused, true); }]
]);
