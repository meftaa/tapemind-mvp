import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readinessChecklist, GUARDIAN_NOTE } from '../src/core/readiness.js';
import { buildReport } from '../src/core/report.js';
import { runMock, runLiveShaped } from './helpers.js';

const state = (c, id) => c.items.find((i) => i.id === id).state;

test('no report: nothing is met', () => {
  const c = readinessChecklist(null);
  assert.equal(state(c, 'spec_match'), 'not met');
  assert.equal(c.advisoryOnly, true);
});

test('mock reports never count toward readiness', async () => {
  const { r } = await runMock('nand');
  const c = readinessChecklist(await buildReport(r));
  assert.equal(state(c, 'spec_match'), 'not met');
  assert.match(c.summary, /not met/);
});

test('a verified live-shaped report still leaves unsealed upgradeability, wallet and data items open', async () => {
  const { r } = await runLiveShaped('popcount8');
  const rep = await buildReport(r); rep.mode = 'live';
  const c = readinessChecklist(rep, { overall: 'OK', at: 'now' });
  assert.equal(state(c, 'spec_match'), 'met');
  assert.equal(state(c, 'coverage'), 'met');
  assert.equal(state(c, 'netlist_binding'), 'met');
  assert.equal(state(c, 'upgradeability'), 'not met');
  for (const id of ['wallet_permissions', 'spending_limits', 'data_sources']) assert.equal(state(c, id), 'not checked');
  for (const id of ['shadow', 'canary', 'human_approval', 'kill_switch', 'formal_limits']) assert.equal(state(c, id), 'advice');
  assert.match(c.summary, /not an approval/);
});

test('guardian note distinguishes blocking policy from human emergency stop', () => {
  const t = GUARDIAN_NOTE.join(' ');
  assert.match(t, /cannot override the gate/);
  assert.match(t, /humans can always stop/);
  assert.ok(!/can never be overridden\./.test(t.replace('"the guardian can never be overridden"', '')));
});

test('a matching truth table cannot clear an unsealed or substituted factory, or unrelated watcher', async () => {
 const { r } = await runLiveShaped('popcount8');
 const rep=await buildReport(r);
 rep.mode='live';
 rep.implementation.factorySealed=false;
 rep.implementation.factoryImplementationListed=rep.implementation.factoryImplementation='0x'+'9'.repeat(40);
 const result=readinessChecklist(rep,{overall:'OK',mode:'live',target:{processor:'other'}});
 for(const id of ['implementation','upgradeability','watcher']) assert.ok(result.blockers.includes(id));
 assert.match(result.summary,/not met/);
});
