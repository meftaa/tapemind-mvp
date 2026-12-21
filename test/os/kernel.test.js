// OS-K: sandbox kernel. Permissions, evidence chain, human console, clock, budget caps, simulated ledger,
// runtime limits. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIVE_CAPABILITIES, HUMAN_CAPABILITIES, GRANTABLE_CAPABILITIES, capabilityProblems, isLive } from '../../src/os/kernel/permissions.js';
import { createEvidenceLog, verifyChain, verifyExport } from '../../src/os/kernel/evidence.js';
import { createClock, SIM_EPOCH } from '../../src/os/kernel/clock.js';
import { enrolledState } from './enrolled.js';
import { createHumanConsole } from '../../src/os/kernel/human.js';
import { createBudget, validateAmount } from '../../src/os/kernel/budget.js';
import { createSimLedger, assertSimAccount } from '../../src/os/kernel/simledger.js';
import { canon, hashOf, prng } from '../../src/os/kernel/canon.js';
import { bootSandbox } from '../../src/os/boot.js';

const OP = 'Test Operator';
const setup = () => { const clock = createClock(); const evidence = createEvidenceLog({ clock }); const human = createHumanConsole({ clock, evidence, stateDir: enrolledState() }); return { clock, evidence, human }; };

test('OS-K1 live and human capabilities are never grantable to a role', () => {
  for (const c of LIVE_CAPABILITIES) { assert.ok(isLive(c)); assert.ok(!GRANTABLE_CAPABILITIES.includes(c)); }
  for (const c of HUMAN_CAPABILITIES) assert.ok(!GRANTABLE_CAPABILITIES.includes(c));
  assert.ok(capabilityProblems(['live.tx']).length > 0);
  assert.ok(capabilityProblems(['human.approve']).length > 0);
  assert.ok(capabilityProblems(['made.up']).length > 0);
  assert.deepEqual(capabilityProblems(['read.spec', 'compute.verify']), []);
  for (const c of ['live.network', 'live.rpc', 'live.sign', 'live.tx', 'live.tapeout', 'live.deploy', 'live.publish', 'live.wallet', 'live.funds', 'live.bridge', 'live.trade', 'live.endpoint_rotate', 'live.onchain_record', 'live.governance_execute', 'live.permission_change', 'live.payment', 'live.release', 'live.promote']) assert.ok(LIVE_CAPABILITIES.includes(c), c);
});

test('OS-K2 evidence log is hash-chained, frozen, tamper-evident and corrections never rewrite', () => {
  const { evidence } = setup();
  evidence.append({ type: 'system', id: 't' }, 'a', { n: 1 });
  evidence.append({ type: 'system', id: 't' }, 'b', { n: 2 });
  assert.equal(evidence.verify().ok, true);
  assert.throws(() => { evidence.entries()[0].data.n = 9; });
  const c = evidence.correct({ type: 'human', id: OP }, 0, 'typo');
  assert.equal(c.data.corrects, 0);
  assert.equal(evidence.entries()[0].data.n, 1);
  const copy = JSON.parse(JSON.stringify(evidence.entries()));
  copy[1].data.n = 7;
  const v = verifyChain(copy);
  assert.equal(v.ok, false); assert.equal(v.firstBad, 1);
  assert.throws(() => evidence.append({ type: 'robot', id: 'x' }, 'e'));
});

test('OS-K3 evidence export verifies offline, detects tampering and is never published', () => {
  const { evidence } = setup();
  evidence.append({ type: 'system', id: 't' }, 'a');
  const b = evidence.export({ by: OP });
  assert.equal(verifyExport(b).ok, true);
  assert.match(b.publication, /not|NOT/);
  const t = JSON.parse(JSON.stringify(b)); t.entries[0].event = 'z';
  assert.equal(verifyExport(t).ok, false);
});

test('OS-K4 human console: named people only, scoped, subject-bound, expiring, forgery-proof', () => {
  const { human, clock } = setup();
  for (const bad of ['', 'agent smith', 'role:main', '42', null]) assert.throws(() => human.approve({ by: bad, scope: 'policy', subject: 'x' }));
  assert.throws(() => human.approve({ by: OP, scope: 'make-me-admin', subject: 'x' }));
  assert.throws(() => human.approve({ by: OP, scope: 'policy' }));
  const a = human.approve({ by: OP, scope: 'policy', subject: 'h1', expiresInMs: 60_000 });
  assert.equal(human.verify(a, { scope: 'policy', subject: 'h1' }).ok, true);
  assert.equal(human.verify(a, { scope: 'release', subject: 'h1' }).ok, false);
  assert.equal(human.verify(a, { scope: 'policy', subject: 'h2' }).ok, false);
  assert.equal(human.verify({ ...a, by: 'Mallory Person' }, { scope: 'policy', subject: 'h1' }).ok, false);
  assert.equal(human.verify({ ...a, tag: 'f'.repeat(64) }, { scope: 'policy', subject: 'h1' }).ok, false);
  clock.advance(61_000);
  assert.match(human.verify(a, { scope: 'policy', subject: 'h1' }).reason, /expired/);
  const b = human.approve({ by: OP, scope: 'policy', subject: 'h3' });
  human.withdraw({ by: OP, approvalId: b.id, reason: 'changed mind' });
  assert.match(human.verify(b, { scope: 'policy', subject: 'h3' }).reason, /withdrawn/);
  const c = human.approve({ by: OP, scope: 'policy', subject: 'h4' });
  human.veto({ by: OP, subject: 'h4', reason: 'no' });
  assert.match(human.verify(c, { scope: 'policy', subject: 'h4' }).reason, /veto/);
  const other = setup().human;
  const d = other.approve({ by: OP, scope: 'policy', subject: 'h5' });
  assert.equal(human.verify(d, { scope: 'policy', subject: 'h5' }).ok, false);
});

test('OS-K5 emergency stop, revoke, restore and permission decisions are human acts recorded as evidence', () => {
  const { human, evidence } = setup();
  human.emergencyStop({ by: OP, reason: 'drill' });
  assert.equal(human.isStopped(), true);
  assert.deepEqual(human.resume({ by: OP, reason: 'ok' }), { resumed: true });
  human.revoke({ by: OP, roleId: 'tapemind.role.15.main', reason: 'x' });
  assert.equal(human.isRevoked('tapemind.role.15.main'), true);
  human.restore({ by: OP, roleId: 'tapemind.role.15.main', reason: 'x' });
  const r = human.decidePermissionChange({ by: OP, proposal: { roleId: 'tapemind.role.15.main', change: 'restrict', reason: 'r' }, accept: false });
  assert.equal(r.accepted, false); assert.equal(human.isRevoked('tapemind.role.15.main'), false);
  const events = evidence.entries().map((e) => e.event);
  for (const e of ['emergency_stop', 'emergency_resume', 'permission_revoked', 'permission_restored', 'permission_change_decision']) assert.ok(events.includes(e), e);
  assert.ok(evidence.entries().every((e) => e.actor.type === 'human' && e.actor.id === OP));
});

test('OS-K6 human console state persists in a state folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tm-os-'));
  try {
    const clock = createClock(); const evidence = createEvidenceLog({ clock });
    const h1 = createHumanConsole({ clock, evidence, stateDir: dir });
    h1.emergencyStop({ by: OP, reason: 'persist' });
    const h2 = createHumanConsole({ clock, evidence, stateDir: dir });
    assert.equal(h2.isStopped(), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('OS-K7 simulated clock only moves forward and starts at the fixed epoch', () => {
  const c = createClock();
  assert.equal(c.now(), SIM_EPOCH);
  assert.throws(() => c.advance(-1));
  assert.throws(() => c.set('2020-01-01T00:00:00Z'));
  const s = createClock({ stepMs: 1000 }); s.now(); assert.equal(s.now(), '2026-01-01T00:00:01.000Z');
});

test('OS-K8 budget caps reject out-of-range input deterministically and touch no wallet', () => {
  for (const [v, code] of [[-1, 'NEGATIVE'], [1.5, 'NOT_INTEGER'], [NaN, 'NOT_A_NUMBER'], ['5', 'NOT_A_NUMBER'], [2e9, 'OUT_OF_RANGE']]) assert.equal(validateAmount(v).code, code);
  assert.throws(() => createBudget({ perTxCap: 10, dailyCap: 5 }));
  assert.throws(() => createBudget({ perTxCap: -1, dailyCap: 5 }));
  const b = createBudget({ perTxCap: 10, dailyCap: 15 });
  const day = Date.parse(SIM_EPOCH);
  assert.equal(b.commit(10, day).ok, true);
  assert.equal(b.check(11, day).code, 'OVER_PER_TX');
  assert.equal(b.commit(6, day).code, 'OVER_DAILY');
  assert.equal(b.commit(6, day + 86_400_000).ok, true);
  assert.match(b.note, /not connected|simulation|SIM/i);
});

test('OS-K9 simulated ledger accepts only sim: accounts and conserves balances', () => {
  assert.throws(() => assertSimAccount('0x52908400098527886E0F7030069857D2E4169EE7'));
  const l = createSimLedger({ accounts: { 'sim:a': 10 } });
  assert.throws(() => l.transfer({ from: 'sim:a', to: '0xabc', amount: 1 }));
  assert.equal(l.transfer({ from: 'sim:a', to: 'sim:b', amount: 11 }).code, 'INSUFFICIENT_SIM_BALANCE');
  const r = l.transfer({ from: 'sim:a', to: 'sim:b', amount: 4 });
  assert.equal(r.ok, true); assert.equal(r.record.realFunds, false);
  assert.equal(l.balance('sim:a') + l.balance('sim:b'), 10);
});

test('OS-K10 canonical hashing and seeded randomness are deterministic', () => {
  assert.equal(canon({ b: 1, a: [2, { d: 3, c: 4 }] }), canon({ a: [2, { c: 4, d: 3 }], b: 1 }));
  assert.equal(hashOf({ x: 1 }), hashOf({ x: 1 }));
  assert.throws(() => canon({ x: NaN }));
  const a = prng(5); const b = prng(5);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('OS-K11 runtime: allow-listed invocation only, depth limit, no live action ever performed', async () => {
  const sb = await bootSandbox();
  const ctx = sb.runtime.probe('brain');
  await assert.rejects(ctx.invoke('treasury', {}), (e) => e.code === 'PERMISSION_DENIED');
  const live = ctx.live('live.tx');
  assert.equal(live.performed, false); assert.equal(live.status, 'DISABLED');
  assert.ok(Object.isFrozen(live));
  await assert.rejects(sb.runtime.invoke('not-a-role', {}));
  const st = sb.runtime.status();
  assert.equal(JSON.stringify(st).includes('live_action_performed'), false);
  assert.equal(sb.evidence.entries({ event: 'live_action_performed' }).length, 0);
});
