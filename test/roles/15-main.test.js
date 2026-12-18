// Contract and behaviour tests for role 15 (main). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('main', [
  ["runs tasks in dependency order, skips dependents of a failure, waits for humans", async ({ sb, run, example }) => { const r = await run({ tasks: [{ id: 'a', role: 'architect', input: { policy: { bad: true } } }, { id: 'b', role: 'nand', deps: ['a'], input: {} }, { id: 'h', role: 'HUMAN', deps: [] }, { id: 'c', role: 'brain', input: { goal: 'allow payment at most cap' } }] }); const s = Object.fromEntries(r.statusView.map((x) => [x.id, x.state])); assert.equal(s.a, 'FAILED'); assert.equal(s.b, 'SKIPPED'); assert.equal(s.h, 'WAITING_FOR_HUMAN'); assert.equal(s.c, 'DONE'); }],
  ["refuses cycles and roles off its allow-list", async ({ sb, run, example }) => { await assert.rejects(run({ tasks: [{ id: 'a', role: 'brain', deps: ['b'] }, { id: 'b', role: 'brain', deps: ['a'] }] }), /cycle/); const r = await run({ tasks: [{ id: 'x', role: 'treasury', input: {} }] }); assert.equal(r.statusView[0].state, 'FAILED'); }]
]);
