// OS-E: unnumbered "Later" phase in safe local form. Agent DAO with human veto, Agent Economy on SIM
// credits, reputation scoring that only proposes restrictions. No governance execution, no automatic
// permission change, no payout. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootEnrolledSandbox as bootSandbox } from './enrolled.js';
import { createDao } from '../../src/os/ecosystem/dao.js';
import { createEconomy } from '../../src/os/ecosystem/economy.js';
import { scoreRoles, proposeRestrictions } from '../../src/os/ecosystem/reputation.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../../src/os/roles/_shared.js';

const OP = 'Test Operator';
const members = [{ id: 'judge', weight: 2 }, { id: 'lawyer', weight: 1 }, { id: 'peace', weight: 1 }];

test('OS-E1 Agent DAO: one vote per member, advisory result, human veto wins, execution DISABLED', async () => {
  const sb = await bootSandbox();
  assert.throws(() => createDao({ human: sb.human, evidence: sb.evidence, members, setBy: '' }));
  assert.throws(() => createDao({ human: sb.human, evidence: sb.evidence, members: [{ id: 'x', weight: 99 }], setBy: OP }));
  const dao = createDao({ human: sb.human, evidence: sb.evidence, setBy: OP, members });
  const p = dao.propose({ by: 'judge', title: 'Raise variant cap', action: { set: 'maxVariants', to: 100 } });
  assert.equal(dao.vote(p.id, 'judge', 'yes').ok, true);
  assert.equal(dao.vote(p.id, 'judge', 'no').ok, false);
  assert.equal(dao.vote(p.id, 'outsider', 'yes').ok, false);
  assert.equal(dao.vote(p.id, 'lawyer', 'maybe').ok, false);
  dao.vote(p.id, 'lawyer', 'yes');
  assert.equal(dao.close(p.id), 'PASSED_ADVISORY');
  const ex = dao.execute(p.id);
  assert.equal(ex.performed, false); assert.equal(ex.status, 'DISABLED');
  assert.equal(sb.evidence.entries({ event: 'live_action_blocked' }).length, 1);
  dao.veto(p.id, { by: OP, reason: 'not now' });
  assert.equal(dao.status(p.id), 'VETOED_BY_HUMAN');
  const q = dao.propose({ by: 'peace', title: 'Quiet one' }); dao.vote(q.id, 'peace', 'yes');
  assert.equal(dao.close(q.id), 'NO_QUORUM');
});

test('OS-E2 Agent Economy: rewards and penalties only from evidence, each used once, SIM credits conserved', async () => {
  const sb = await bootSandbox();
  for (let i = 0; i < 2; i++) await sb.runtime.invoke('verifier', { policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate().netlistHex });
  await sb.runtime.invoke('main', { tasks: [{ id: 'x', role: 'treasury' }] });
  const eco = createEconomy({ roles: ['verifier', 'main'], evidence: sb.evidence });
  const s1 = eco.settleFromEvidence(sb.evidence.entries());
  assert.equal(s1.rewards, 2); assert.ok(s1.penalties >= 1);
  assert.equal(eco.settleFromEvidence(sb.evidence.entries()).rewards, 0);
  assert.equal(eco.conserved(), true);
  assert.equal(eco.trade({ from: 'verifier', to: 'main', amount: 1, item: 'report' }).ok, true);
  assert.equal(eco.trade({ from: 'verifier', to: 'main', amount: -5, item: 'x' }).ok, false);
  assert.equal(eco.trade({ from: 'main', to: 'verifier', amount: 10_000, item: 'x' }).ok, false);
  assert.ok(Object.keys(eco.balances()).every((a) => a.startsWith('sim:')));
  assert.equal(eco.payout({ to: '0xabc' }).status, 'DISABLED');
});

test('OS-E3 reputation proposes restrictions; only a named human decision changes a permission', async () => {
  const sb = await bootSandbox();
  for (let i = 0; i < 4; i++) await sb.runtime.invoke('main', { tasks: [{ id: 'x', role: 'treasury' }] });
  const before = sb.evidence.entries({ event: 'permission_revoked' }).length;
  const rep = proposeRestrictions(scoreRoles(sb.evidence.entries()));
  const prop = rep.proposals.find((p) => p.roleId === 'main');
  assert.ok(prop); assert.equal(prop.automatic, false);
  assert.equal(sb.evidence.entries({ event: 'permission_revoked' }).length, before);
  await assert.doesNotReject(sb.runtime.invoke('brain', { goal: 'x' }));
  assert.throws(() => sb.human.decidePermissionChange({ by: 'agent main', proposal: prop, accept: true }));
  sb.human.decidePermissionChange({ by: OP, proposal: prop, accept: true, reason: 'agreed' });
  await assert.rejects(sb.runtime.invoke('main', { tasks: [] }), (e) => e.code === 'PERMISSION_DENIED');
});
