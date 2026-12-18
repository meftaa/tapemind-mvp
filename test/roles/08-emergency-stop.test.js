// Contract and behaviour tests for role 8 (emergency-stop). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('emergency-stop', [
  ["a named human stops everything, revokes and resumes; it never moves funds", async ({ sb, run, example }) => { const s = await run({ action: 'stop', reason: 'drill' }); assert.equal(s.stop.by, OPERATOR); await assert.rejects(sb.runtime.invoke('architect', { policy: SPEND_CAP_POLICY, draft: true }), (e) => e.code === 'EMERGENCY_STOP_ACTIVE'); await run({ action: 'resume' }); await assert.doesNotReject(sb.runtime.invoke('architect', { policy: SPEND_CAP_POLICY, draft: true, maxVariants: 2 })); const w = await run({ action: 'withdraw' }); assert.equal(w.refused, true); }],
  ["an AI role cannot reach it through Main", async ({ sb, run, example }) => { const r = await sb.runtime.invoke('main', { tasks: [{ id: 'x', role: 'emergency-stop', input: { action: 'resume' } }] }); assert.equal(r.statusView[0].state, 'FAILED'); assert.equal(r.statusView[0].error, 'PERMISSION_DENIED'); }]
]);
