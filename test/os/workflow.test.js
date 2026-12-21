// OS-W: end-to-end local workflow. Human goal and limits -> Translator -> Brain -> Main/Super ->
// Architect -> NAND -> Arena -> Circuit Doctor -> Verifier/Watcher -> Guardian -> evidence -> learning
// proposal. Offline and deterministic; nothing live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootEnrolledSandbox } from './enrolled.js';
import { runWorkflow as executeWorkflow, DEFAULT_CLOCK, NOTHING_LIVE } from '../../src/os/workflow/pipeline.js';
import { bootSandbox } from '../../src/os/boot.js';
import { verifyExport } from '../../src/os/kernel/evidence.js';

const runWorkflow = async (options) => executeWorkflow({ ...options, sandbox: options.sandbox ?? await bootEnrolledSandbox({ clockStart: DEFAULT_CLOCK }) });
const GOAL = 'Allow a payment only when the amount is at most the cap';
const OP = 'Test Operator';
const ALL = { policy: true, release: true, promotion: true };
const noLive = (r) => { assert.equal(r.liveActions, 'DISABLED'); assert.ok(r.evidence.chain.ok); assert.equal(JSON.stringify(r).includes('live_action_performed'), false); };

test('OS-W1 the full path with named approvals ends ELIGIBLE with the live action disabled', async () => {
  const r = await runWorkflow({ goal: GOAL, operator: OP, decisions: ALL });
  assert.equal(r.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  const stages = r.stages.map((s) => s.stage);
  for (const s of ['plan-and-translate', 'candidates-and-optimise', 'arena', 'verify-and-watch', 'guardian-and-conflicts', 'record-and-learn']) assert.ok(stages.includes(s), s);
  assert.deepEqual(r.humanGates.map((g) => [g.gate, g.state, g.by]), [['policy', 'APPROVED', OP], ['release', 'APPROVED', OP], ['promotion', 'APPROVED', OP]]);
  assert.equal(r.verification.outcome, 'VERIFIED_AGAINST_SPEC');
  assert.equal(r.guardian.decision, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  assert.equal(r.promotion.ok, true); assert.match(r.promotion.live, /DISABLED/);
  assert.equal(r.auditExport.chainOk, true); assert.match(r.auditExport.publication, /not|NOT/);
  assert.equal(r.learning.authority, 'none'); assert.equal(r.learning.trusted, false);
  assert.equal(r.runtime.counters.liveBlocked, 1);
  assert.equal(r.statement, NOTHING_LIVE);
  noLive(r);
});

test('OS-W2 without a named operator the workflow waits at the policy gate and builds nothing trusted', async () => {
  const r = await runWorkflow({ goal: GOAL });
  assert.equal(r.status, 'WAITING_FOR_HUMAN_POLICY_APPROVAL');
  assert.equal(r.verification ?? null, null);
  noLive(r);
});

test('OS-W3 a Bangla goal reaches the same eligible result as the English one', async () => {
  const bn = await runWorkflow({ goal: 'পেমেন্টের পরিমাণ সীমা এর বেশি না হলে অনুমতি দাও', operator: OP, decisions: { policy: true, release: true } });
  const en = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true, release: true } });
  assert.equal(bn.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  assert.equal(bn.translation.detectedLanguage ?? bn.translation.language, 'bn');
  assert.deepEqual(bn.policy.rules, en.policy.rules);
});

test('OS-W4 an ambiguous goal asks for clarification instead of guessing', async () => {
  const r = await runWorkflow({ goal: 'make it nice', operator: OP, decisions: ALL });
  assert.equal(r.status, 'NEEDS_CLARIFICATION');
  noLive(r);
});

test('OS-W5 the unresolved processor implementation mismatch blocks at the Guardian', async () => {
  const r = await runWorkflow({ goal: GOAL, operator: OP, decisions: ALL, watchProcessor: 'sim:processor-2' });
  assert.equal(r.status, 'BLOCKED_BY_GUARDIAN');
  assert.equal(r.guardian.decision, 'BLOCKED');
  assert.equal(r.promotion.ok, false);
});

test('OS-W6 an injected fault is diagnosed, repaired as a new candidate, re-checked and learned from', async () => {
  const r = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true, release: true }, injectFault: true });
  const stages = r.stages.map((s) => s.stage);
  assert.ok(stages.includes('circuit-doctor')); assert.ok(stages.includes('arena-recheck'));
  assert.equal(r.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  assert.ok(r.learning.lessons.some((l) => /failed closed/.test(l)));
});

test('OS-W7 without a release approval the Guardian path waits; promotion needs its own approval', async () => {
  const a = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true } });
  assert.equal(a.status, 'WAITING_FOR_HUMAN_RELEASE_APPROVAL');
  assert.equal(a.arena.acceptedGate2Arena?.status ?? a.stages.find((s) => s.stage === 'arena').acceptedGate2Arena, 'ARENA_COMPARISON_COMPLETE');
  const b = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true, release: true } });
  assert.equal(b.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  assert.equal(b.promotion.ok, false);
});

test('OS-W8 an emergency stop by a human halts the workflow', async () => {
  const sb = await bootSandbox({ clockStart: '2026-01-01T00:15:00.000Z' });
  sb.human.emergencyStop({ by: OP, reason: 'drill' });
  const r = await runWorkflow({ goal: GOAL, operator: OP, decisions: ALL, sandbox: sb });
  assert.equal(r.status, 'STOPPED_BY_HUMAN');
});

test('OS-W9 the workflow is deterministic apart from approval tags and its audit export verifies', async () => {
  const a = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true, release: true }, includeBundle: true });
  const b = await runWorkflow({ goal: GOAL, operator: OP, decisions: { policy: true, release: true } });
  assert.equal(a.verification.reportHash, b.verification.reportHash);
  assert.equal(a.policyHash, b.policyHash);
  assert.equal(verifyExport(a.auditBundle).ok, true);
});
