// Contract and behaviour tests for role 6 (arena). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('arena', [
  ["compares candidates exhaustively, guards the domain and re-runs the accepted Gate 2 Arena", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.arena.passed, 2); assert.equal(r.arena.promoted, false); assert.ok(r.adversarialDomainGuard.every((a) => a.guard === 'REJECTED_BEFORE_EVALUATION')); assert.equal(r.acceptedGate2Arena.status, 'ARENA_COMPARISON_COMPLETE'); assert.equal(r.tapedOut, false); }],
  ["a failing candidate fails closed and is never ranked", async ({ sb, run, example }) => { const ex = await example(); const bad = { id: 'bad', netlistHex: ex.candidates[0].netlistHex.slice(0, -2) + (ex.candidates[0].netlistHex.endsWith('02') ? '03' : '02') }; const r = await run({ ...ex, candidates: [...ex.candidates, bad] }); const b = r.arena.candidates.find((c) => c.id === 'bad'); assert.equal(b.status, 'FAILED_CLOSED'); assert.ok(!r.arena.paretoFront.some((c) => c.id === 'bad')); }]
]);
