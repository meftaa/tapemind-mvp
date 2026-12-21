// LOCAL ONLY — NOT TAPED OUT. No external network, wallet or credentials.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootSandbox, bootDemoSandbox } from '../../src/os/boot.js';
import { enrollOperator } from '../../src/os/kernel/human.js';
import { hashOf } from '../../src/os/kernel/canon.js';
import { runWorkflow, DEFAULT_CLOCK } from '../../src/os/workflow/pipeline.js';
import { runGate3Demo } from '../../src/os/workflow/gate3-demo.js';
import { guardianSubject } from '../../src/os/roles/03-guardian/index.js';
import { fixture } from '../../src/os/fixtures/data.js';
import { enrolledState, bootEnrolledSandbox } from './enrolled.js';

const by = 'Test Operator';
const policy = { by, scope: 'policy', subject: 'fixture' };
const start = { clockStart: DEFAULT_CLOCK };
const authDenied = (err) => err.code === 'HUMAN_CONTROL_REQUIRED';

test('G3-01 typed names and flags alone never authenticate the default console or workflow', async () => {
  const sb = await bootSandbox(start);
  assert.throws(() => sb.human.approve(policy), authDenied);
  await assert.rejects(runWorkflow({ goal: 'Allow a payment only when the amount is at most the cap',
    operator: by, decisions: { policy: true, release: true } }), authDenied);
  assert.equal(sb.evidence.entries({ event: 'human_approval' }).length, 0);
});

test('G3-02 current OS account, enrollment and exact name required at issue and use', async () => {
  const stateDir = enrolledState();
  const { human } = await bootSandbox({ stateDir });
  assert.throws(() => enrollOperator({ stateDir, by: 'Other Person' }), { code: 'EEXIST' });
  assert.throws(() => human.approve({ ...policy, by: 'Other Person' }), authDenied);
  const a = human.approve(policy);
  assert.equal(a.mode, 'OS_ACCOUNT');
  assert.equal(human.verify(a, policy).ok, true);
  assert.equal(existsSync(join(stateDir, 'console.key')), false);
  const restarted = await bootSandbox({ stateDir });
  assert.equal(restarted.human.verify(a, policy).ok, false);
  const path = join(stateDir, 'operator.json');
  const record = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify({ ...record, identity: 'other account' }));
  assert.throws(() => human.approve(policy), authDenied);
  assert.equal(human.verify(a, policy).ok, false);
  writeFileSync(path, 'not JSON');
  assert.throws(() => human.approve(policy), authDenied);
  if (process.platform !== 'win32') {
    writeFileSync(path, JSON.stringify(record));
    chmodSync(path, 0o644);
    assert.throws(() => human.approve(policy), authDenied);
    chmodSync(path, 0o600);
    chmodSync(stateDir, 0o755);
    assert.throws(() => human.approve(policy), authDenied);
  }
});

test('G3-03 demo identity stays isolated, including when the same name is enrolled', async () => {
  const stateDir = enrolledState();
  const sb = await bootSandbox({ stateDir });
  await assert.rejects(bootDemoSandbox({ stateDir }), /simulated console/);
  const demo = await bootDemoSandbox(start);
  const a = demo.human.approve(policy);
  assert.equal(a.mode, 'SIMULATED_ONLY');
  assert.equal(sb.human.verify(a, policy).ok, false);
  assert.equal(demo.human.verify(sb.human.approve(policy), policy).ok, false);
  const report = await runGate3Demo({ operator: by });
  assert.equal(report.operatorMode, 'SIMULATED_ONLY');
  assert.equal(report.guardian.releaseAction.performed, false);
});

test('G3-04 a separate stop persists across consoles and cannot be lifted by a different name', async () => {
  const stateDir = enrolledState();
  const a = await bootSandbox({ stateDir });
  const b = await bootSandbox({ stateDir });
  const approval = a.human.approve(policy);
  await b.runtime.invoke('emergency-stop', { action: 'stop' }, { human: { by } });
  assert.equal(a.human.isStopped(), true);
  assert.equal(a.human.verify(approval, policy).ok, false);
  await assert.rejects(a.runtime.invoke('guardian', {}), { code: 'EMERGENCY_STOP_ACTIVE' });
  assert.throws(() => b.human.resume({ by: 'Other Person' }), authDenied);
  b.human.resume({ by });
  assert.equal(a.human.isStopped(), false);
});

const approve = (sb, input) => sb.human.approve({
  by, scope: input.scope.action === 'promotion' ? 'promotion' : 'release',
  subject: guardianSubject(input.subject, input.verification, input.watch, input.scope),
});
async function setup() {
  const sb = await bootEnrolledSandbox(start);
  const candidate = await sb.registry.get('verifier').module.example();
  const { verification } = await sb.runtime.invoke('verifier', candidate);
  const watch = await sb.runtime.invoke('watcher', { baseline: { processor: 'sim:processor-1' } });
  const subject = { specHash: verification.specHash, netlistSha256: verification.netlistSha256 };
  const scope = { action: 'release', expiresAt: '2026-01-02T00:00:00Z', permissions: [] };
  const input = { subject, verification, watch, scope };
  input.approval = approve(sb, input);
  const gate = (patch = {}) => sb.runtime.invoke('guardian', { ...input, ...patch });
  const blocked = async (patch, check) => {
    const r = await gate(patch);
    assert.equal(r.decision, 'BLOCKED');
    assert.equal(r.releaseAction.performed, false);
    assert.ok(r.failed.includes(check), JSON.stringify(r.failed));
  };
  return { sb, candidate, input, gate, blocked };
}

test('G3-05 registered approval only authorizes the specific simulated action, never a live action', async () => {
  const { sb, input, gate, blocked } = await setup();
  for (const action of ['release', 'tapeout', 'promotion']) {
    const scope = { ...input.scope, action };
    const approval = approve(sb, { ...input, scope });
    const r = await gate({ scope, approval });
    assert.equal(r.operatorMode, 'OS_ACCOUNT');
    assert.equal(r.decision, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    assert.equal(r.releaseAction.performed, false);
    assert.equal(r.releaseAction.status, 'DISABLED');
    assert.equal(r.subject.watchHash, input.watch.reportHash);
    assert.equal(r.subject.verificationHash, input.verification.reportHash);
  }
  await blocked({ approval: null }, 'human_approval');
  await blocked({ approval: { ...input.approval, by: 'Other Person' } }, 'human_approval');
  await blocked({ scope: { ...input.scope, action: 'tapeout' } }, 'human_approval');
  await blocked({ scope: { ...input.scope, expiresAt: '2026-01-03T00:00:00Z' } }, 'human_approval');
});

test('G3-06 hashes, full coverage and original verifier output are mandatory', async () => {
  const { input: { subject, verification: v }, blocked } = await setup();
  for (const field of ['specHash', 'netlistSha256']) {
    await blocked({ subject: { ...subject, [field]: hashOf('other') } }, 'hash_binding');
    await blocked({ subject: { ...subject, [field]: '0x01' } }, 'subject');
  }
  for (const patch of [
    { coverage: { ...v.coverage, checked: 255 } }, { coverage: { total: 1, checked: 1 } },
    { verified: false }, { mismatchCount: 1 }, { reportHash: hashOf('other') },
    { netlistHex: '0x00' }, { spec: { ...v.spec, inputs: [] } },
  ]) await blocked({ verification: { ...v, ...patch } }, 'verified');
});

test('G3-07 expired, malformed, ambiguous or expanded scopes fail closed', async () => {
  const { input, blocked } = await setup();
  for (const expiresAt of [DEFAULT_CLOCK, '2026-03-01T00:00:00Z', '2026-01-02', '2026-01-01T25:00:00Z', 'bad']) {
    await blocked({ scope: { ...input.scope, expiresAt } }, 'expiry');
  }
  for (const patch of [{ action: null }, { action: 'other' }, { permissions: undefined },
    { permissions: ['write.state'] }, { extra: 'unexpected' }]) {
    await blocked({ scope: { ...input.scope, ...patch } }, 'scope');
  }
});

test('G3-08 clean summary alone, altered rows, supplied observations and stale watch all block', async () => {
  const { sb, input, blocked } = await setup();
  await blocked({ watch: { overall: 'OK', checks: [] } }, 'watcher');
  await blocked({ watch: { ...input.watch, checks: input.watch.checks.slice(1) } }, 'watcher');
  await blocked({ implementationStatus: 'mismatch-unresolved' }, 'implementation');
  await blocked({ implementationStatus: 'unknown' }, 'implementation');
  const custom = await sb.runtime.invoke('watcher', { observation: fixture('chainState') });
  assert.equal(custom.overall, 'OK');
  await blocked({ watch: custom, approval: approve(sb, { ...input, watch: custom }) }, 'watcher');
  const watch = await sb.runtime.invoke('watcher', {});
  const approval = approve(sb, { ...input, watch });
  sb.clock.advance(30 * 60_000);
  await blocked({ watch, approval }, 'watcher');
});

test('G3-09 watch must follow the current verification and cannot mask an observed mismatch', async () => {
  const { sb, candidate, input, blocked } = await setup();
  const watch = await sb.runtime.invoke('watcher', { baseline: { processor: 'sim:processor-2' } });
  await blocked({ watch, implementationStatus: 'matched', approval: approve(sb, { ...input, watch }) }, 'implementation');
  await blocked({}, 'watcher');
  await sb.runtime.invoke('verifier', candidate);
  await blocked({}, 'watcher');
  const elsewhere = await bootEnrolledSandbox(start);
  const r = await elsewhere.runtime.invoke('guardian', { ...input, approval: approve(elsewhere, input) });
  assert.ok(r.failed.includes('verified') && r.failed.includes('watcher'));
});

test('G3-10 withdrawal, veto or expiry independently block a matching approval', async () => {
  const { sb, input, blocked } = await setup();
  const expired = sb.human.approve({ by, scope: 'release', expiresInMs: 1,
    subject: guardianSubject(input.subject, input.verification, input.watch, input.scope) });
  sb.clock.advance(1);
  await blocked({ approval: expired }, 'human_approval');
  sb.human.withdraw({ by, approvalId: input.approval.id });
  await blocked({}, 'human_approval');
  sb.human.veto({ by, subject: { action: 'release', ...input.subject } });
  await blocked({ approval: approve(sb, input) }, 'not_vetoed');
});
