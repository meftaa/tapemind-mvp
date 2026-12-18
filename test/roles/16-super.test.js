// Contract and behaviour tests for role 16 (super). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('super', [
  ["finds contradictory decisions, authority claims and write conflicts but decides nothing", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.ok, false); assert.ok(r.conflicts.some((c) => c.type === 'CONTRADICTORY_DECISIONS')); const r2 = await run({ outputs: [{ role: 'x', authority: 'human' }], tasks: [{ id: 't1', writes: ['f'] }, { id: 't2', writes: ['f'] }] }); assert.deepEqual(r2.conflicts.map((c) => c.type).sort(), ['AUTHORITY_CLAIM', 'WRITE_CONFLICT']); }]
]);
