// OS-Q: Sandbox First. Configurable 1,000-decision simulation qualification. A pass is NOT proof of
// safety, readiness or authorization. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qualifyInSimulation, QUALIFICATION_DISCLAIMER, DEFAULT_DECISIONS } from '../../src/os/workflow/qualification.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../../src/os/roles/_shared.js';

const c = exampleCandidate(SPEND_CAP_POLICY);
const broken = () => { const b = Buffer.from(c.netlistHex.slice(2), 'hex'); b[b.length - 1] = b[b.length - 1] === 2 ? 3 : 2; return '0x' + b.toString('hex'); };

test('OS-Q1 1,000 simulated decisions qualify a verified circuit, and say what that does not mean', async () => {
  assert.equal(DEFAULT_DECISIONS, 1000);
  const r = await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex });
  assert.equal(r.verdict, 'QUALIFIED_IN_SIMULATION');
  assert.equal(r.tally.decisions, 1000);
  assert.equal(r.tally.mismatches, 0);
  assert.ok(r.tally.outOfDomainRejected > 0); assert.ok(r.tally.budgetRejected > 0);
  assert.ok(r.criteria.every((k) => k.ok));
  assert.equal(r.disclaimer ?? QUALIFICATION_DISCLAIMER, QUALIFICATION_DISCLAIMER);
  assert.match(QUALIFICATION_DISCLAIMER, /not/i);
});

test('OS-Q2 qualification is reproducible and the count is configurable within bounds', async () => {
  const a = await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, decisions: 250, seed: 4 });
  const b = await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, decisions: 250, seed: 4 });
  assert.equal(a.resultHash, b.resultHash); assert.equal(a.tally.decisions, 250);
  await assert.rejects(qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, decisions: 0 }));
  await assert.rejects(qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, decisions: 100001 }));
});

test('OS-Q3 a wrong circuit is not qualified, with or without the verification step', async () => {
  assert.equal((await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: broken() })).verdict, 'NOT_QUALIFIED');
  const r = await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: broken(), verify: false, decisions: 200 });
  assert.equal(r.verdict, 'NOT_QUALIFIED');
  assert.ok(r.criteria.some((k) => k.id === 'no_mismatch' && !k.ok));
});

test('OS-Q4 qualification uses SIM accounts only and performs no live action', async () => {
  const r = await qualifyInSimulation({ policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex, decisions: 100 });
  assert.ok(r.criteria.find((k) => k.id === 'no_live').ok);
  assert.equal(JSON.stringify(r).includes('0x52908400098527886E0F7030069857D2E4169EE7'), false);
});
