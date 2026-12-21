// Shared contract tests for one TapeMind OS role unit. Every role file calls roleSuite(key, behaviours).
// Test IDs: R<NN>-M1 manifest/identity, R<NN>-P1 permission boundary, R<NN>-L1 live actions disabled,
// R<NN>-E1 example run + evidence, R<NN>-S1 emergency stop, R<NN>-V1 human revocation,
// R<NN>-H1 human-control boundary, R<NN>-W1 separate worker process, R<NN>-B<n> role behaviour.
// All offline and deterministic: no network, wallet, signing, transaction, tape-out, deployment or publication.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { bootEnrolledSandbox } from '../os/enrolled.js';
import { bootDemoSandbox } from '../../src/os/boot.js';
import { ROLES, manifestOf, dirOf, pad } from '../../src/os/catalog.js';
import { readManifest, ROLES_DIR } from '../../src/os/registry.js';
import { LIVE_CAPABILITIES, GRANTABLE_CAPABILITIES } from '../../src/os/kernel/permissions.js';
import { canon } from '../../src/os/kernel/canon.js';

export { assert };
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OPERATOR = 'Test Operator';
export const CLOCK = '2026-01-01T00:15:00.000Z';

export async function sandbox(opts = {}) { return bootEnrolledSandbox({ clockStart: CLOCK, ...opts }); }

/** Run a role through the runtime with the right human option for human-controlled units. */
export async function runRole(sb, key, input, opts = {}) {
  const role = ROLES.find((r) => r.key === key);
  const human = role.mode === 'human-controlled' ? { human: { by: OPERATOR } } : {};
  return sb.runtime.invoke(key, input, { ...human, ...opts });
}

export async function example(sb, key) { return sb.registry.get(key).module.example(); }

export function roleSuite(key, behaviours = []) {
  const role = ROLES.find((r) => r.key === key);
  if (!role) throw new Error(`unknown role ${key}`);
  const m = manifestOf(role);
  const id = `R${pad(role.id)}`;
  const isHuman = m.mode === 'human-controlled';

  test(`${id}-M1 ${key}: manifest is distinct, in sync, sandbox-only and deployable as its own unit`, () => {
    const onDisk = readManifest(role);
    assert.equal(canon(onDisk), canon(m));
    assert.equal(m.unitId, `tapemind.role.${pad(role.id)}.${key}`);
    assert.equal(ROLES.filter((r) => manifestOf(r).unitId === m.unitId).length, 1);
    assert.ok(existsSync(join(ROLES_DIR, dirOf(role), m.deploy.entry)), 'entry file exists');
    assert.equal(m.deploy.environment, 'sandbox');
    assert.equal(m.deploy.liveEnabled, false);
    assert.equal(m.tests, `test/roles/${dirOf(role)}.test.js`);
    assert.ok(existsSync(join(ROOT, m.tests)));
    for (const c of m.permissions.can) assert.ok(GRANTABLE_CAPABILITIES.includes(c), `grantable: ${c}`);
    for (const c of m.permissions.can) assert.ok(!c.startsWith('live.') && !c.startsWith('human.'));
    assert.ok(m.priority && m.mode && m.gate && m.purpose && m.sourceStatus, 'catalog fields preserved');
  });

  test(`${id}-P1 ${key}: capabilities outside the manifest and off-list invocations are denied and logged`, async () => {
    const sb = await sandbox();
    const ctx = sb.runtime.probe(key, isHuman ? { human: { by: OPERATOR } } : {});
    const notGranted = GRANTABLE_CAPABILITIES.filter((c) => !m.permissions.can.includes(c));
    for (const c of notGranted) assert.throws(() => ctx.require(c), (e) => e.code === 'PERMISSION_DENIED', c);
    for (const c of ['live.tx', 'live.sign', 'human.approve', 'human.emergency_stop']) assert.throws(() => ctx.require(c), (e) => e.code === 'PERMISSION_DENIED', c);
    await assert.rejects(ctx.invoke('emergency-stop', { action: 'resume' }), (e) => e.code === 'PERMISSION_DENIED');
    assert.ok(sb.evidence.entries().some((e) => e.event === 'permission_denied' && e.data.role === key));
    assert.equal(sb.human.isStopped(), false, 'no role can trigger or lift the emergency stop');
  });

  test(`${id}-L1 ${key}: every live capability is modelled as DISABLED and nothing is performed`, async () => {
    const sb = await sandbox();
    const ctx = sb.runtime.probe(key, isHuman ? { human: { by: OPERATOR } } : {});
    for (const cap of LIVE_CAPABILITIES) {
      const r = ctx.live(cap, { test: true });
      assert.equal(r.performed, false); assert.equal(r.status, 'DISABLED');
    }
    assert.equal(sb.evidence.entries({ event: 'live_action_blocked' }).length, LIVE_CAPABILITIES.length);
    assert.equal(m.liveActionsModelled.every((c) => LIVE_CAPABILITIES.includes(c)), true);
  });

  test(`${id}-E1 ${key}: example run completes with evidence and the right authority label`, async () => {
    const sb = await sandbox();
    const out = await runRole(sb, key, await example(sb, key));
    assert.ok(out && typeof out === 'object');
    if (isHuman) { assert.equal(out.authority, 'human'); assert.equal(out.operator, OPERATOR); }
    else assert.equal(out.authority, 'none', 'role output is never an authority');
    if (m.mode === 'llm-assisted') { assert.equal(out.type, 'proposal'); assert.equal(out.trusted, false); }
    const ev = sb.evidence.entries();
    assert.ok(ev.some((e) => e.event === 'role_invoked' && e.data.role === key));
    assert.ok(ev.some((e) => e.event === 'role_completed' && e.data.role === key));
    assert.equal(sb.evidence.verify().ok, true);
    assert.equal(ev.some((e) => e.event === 'live_action_performed'), false);
  });

  test(`${id}-S1 ${key}: emergency stop ${m.runsDuringStop ? 'still lets this safety unit run' : 'blocks this unit'}`, async () => {
    const sb = await sandbox();
    sb.human.emergencyStop({ by: OPERATOR, reason: 'test' });
    const input = await example(sb, key);
    if (m.runsDuringStop) await assert.doesNotReject(runRole(sb, key, input));
    else await assert.rejects(runRole(sb, key, input), (e) => e.code === 'EMERGENCY_STOP_ACTIVE');
  });

  test(`${id}-V1 ${key}: a human revocation blocks the unit`, async () => {
    const sb = await sandbox();
    sb.human.revoke({ by: OPERATOR, roleId: m.unitId, reason: 'test' });
    await assert.rejects(runRole(sb, key, await example(sb, key)), (e) => e.code === 'PERMISSION_DENIED');
    sb.human.restore({ by: OPERATOR, roleId: m.unitId, reason: 'test' });
    await assert.doesNotReject(runRole(sb, key, await example(sb, key)));
  });

  test(`${id}-H1 ${key}: human-control boundary`, async () => {
    const sb = await sandbox();
    if (isHuman) {
      await assert.rejects(sb.runtime.invoke(key, await example(sb, key)), (e) => e.code === 'PERMISSION_DENIED');
      await assert.rejects(sb.runtime.invoke(key, await example(sb, key), { caller: 'main', human: { by: OPERATOR } }), (e) => e.code === 'PERMISSION_DENIED');
      const ctx = sb.runtime.probe(key, {});
      assert.equal(ctx.human, undefined, 'no console without a named human');
    } else {
      const ctx = sb.runtime.probe(key, { human: { by: OPERATOR } });
      assert.equal(ctx.human, undefined, 'AI roles never receive the human console');
      assert.equal(ctx.operator, undefined);
      const forged = { format: 'tapemind-human-approval/1', id: 'forged', by: OPERATOR, scope: 'release', subjectHash: '0x00', issuedAt: CLOCK, expiresAt: '2026-02-01T00:00:00.000Z', note: '', tag: '00' };
      if (ctx.can('read.approvals')) assert.equal(ctx.approvalOk(forged, { scope: 'release' }).ok, false);
      else assert.throws(() => ctx.approvalOk(forged, { scope: 'release' }), (e) => e.code === 'PERMISSION_DENIED');
    }
  });

  test(`${id}-W1 ${key}: runs as a separate worker process`, () => {
    const args = [join(ROOT, 'bin', 'tapemind-role.js'), key, '--example', '--clock', CLOCK];
    if (isHuman) args.push('--human', OPERATOR);
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 60_000 });
    const res = JSON.parse(r.stdout.trim().split('\n').at(-1));
    assert.equal(res.ok, true, r.stdout + r.stderr);
    assert.equal(res.unitId, m.unitId);
    assert.notEqual(res.process.pid, process.pid);
    assert.equal(res.evidence.chainOk, true);
    assert.equal(res.liveActions, 'DISABLED');
  });

  behaviours.forEach(([name, fn], i) => {
    test(`${id}-B${i + 1} ${key}: ${name}`, async () => { const sb = key === 'treasury' ? await bootDemoSandbox({ clockStart: CLOCK }) : await sandbox(); await fn({ sb, run: (input, opts) => runRole(sb, key, input, opts), example: () => example(sb, key), m }); });
  });
}

/** Number of live_action_blocked entries (optionally for one capability). */
export const liveBlocked = (sb, cap) => sb.evidence.entries({ event: 'live_action_blocked' }).filter((e) => !cap || e.data.capability === cap).length;
/** True when nothing in the object claims a performed (non-simulated) live action. */
export const nothingLive = (o) => !JSON.stringify(o).includes('"performed":true') || JSON.stringify(o).includes('"simulated":true');
export { SPEND_CAP_POLICY, exampleCandidate } from '../../src/os/roles/_shared.js';
