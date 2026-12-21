// OS-X: circuit pipeline. Policy format, compiler variants (<=100), NAND-only optimiser, sandbox
// arena, genetics (mutation and crossover make new untrusted candidates), version store with
// sandbox-only promote and rollback. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePolicy, policyHash, evaluatePolicy, checkDomain, policyToSpec, SPEND_CAP_POLICY, POLICY_LIMITS } from '../../src/os/circuit/policy.js';
import { compilePolicy, variantOptionSets, MAX_VARIANTS } from '../../src/os/circuit/compiler.js';
import { optimizeNetlist } from '../../src/os/circuit/optimize.js';
import { runSandboxArena, SANDBOX_ARENA_MAX } from '../../src/os/circuit/sandbox-arena.js';
import { mutate, crossover, MUTATIONS } from '../../src/os/circuit/genetics.js';
import { createVersionStore } from '../../src/os/circuit/versions.js';
import { verifyLocal } from '../../src/os/circuit/local-verify.js';
import { createClock } from '../../src/os/kernel/clock.js';
import { createEvidenceLog } from '../../src/os/kernel/evidence.js';
import { enrolledState } from './enrolled.js';
import { createHumanConsole } from '../../src/os/kernel/human.js';

const P = normalizePolicy(SPEND_CAP_POLICY);
const spec = policyToSpec(P);

test('OS-X1 policies are bounded and evaluate exactly; out-of-domain values are rejected', () => {
  assert.equal(evaluatePolicy(P, { amount: 3, cap: 5 }), 1);
  assert.equal(evaluatePolicy(P, { amount: 6, cap: 5 }), 0);
  for (const v of [16, -1, 2.5, null, '7']) assert.equal(checkDomain(P, { amount: v, cap: 1 }).ok, false);
  assert.throws(() => normalizePolicy({ ...SPEND_CAP_POLICY, inputs: [{ name: 'a', width: 7 }, { name: 'b', width: 7 }] }));
  assert.ok(POLICY_LIMITS.maxInputBits <= 12);
  assert.equal(policyHash(P), policyHash(normalizePolicy(SPEND_CAP_POLICY)));
});

test('OS-X2 up to 100 bounded variants, each passes the exhaustive local check', async () => {
  const sets = variantOptionSets(1, 500);
  assert.ok(sets.length <= MAX_VARIANTS);
  for (const o of sets.slice(0, 12)) {
    const c = compilePolicy(P, o);
    const v = await verifyLocal({ spec, netlist: c.bytes, nIn: 8, nOut: 1 });
    assert.equal(v.verified ?? v.ok, true, JSON.stringify(o));
  }
});

test('OS-X3 the NAND optimiser keeps behaviour and never grows the circuit', async () => {
  const c = compilePolicy(P, variantOptionSets(1, 3)[1]);
  const o = optimizeNetlist(c.bytes, 8);
  const bytes = o.bytes ?? o;
  assert.ok(bytes.length <= c.bytes.length);
  const v = await verifyLocal({ spec, netlist: bytes, nIn: 8, nOut: 1 });
  assert.equal(v.verified ?? v.ok, true);
});

test('OS-X4 the sandbox arena ranks only passing candidates and fails closed on a wrong one', () => {
  const good = compilePolicy(P, variantOptionSets(1, 2)[0]).bytes;
  const bad = Uint8Array.from(good); bad[bad.length - 1] ^= 1;
  const r = runSandboxArena(spec, [{ id: 'good', bytes: good }, { id: 'bad', bytes: bad }]);
  assert.equal(r.candidates.find((c) => c.id === 'bad').status, 'FAILED_CLOSED');
  assert.equal(r.candidates.find((c) => c.id === 'good').status, 'PASSED_FULL_LOCAL_CHECK');
  assert.ok(SANDBOX_ARENA_MAX >= 100);
  assert.throws(() => runSandboxArena(spec, Array.from({ length: SANDBOX_ARENA_MAX + 1 }, (_, i) => ({ id: `c${i}`, bytes: good }))));
});

test('OS-X5 mutation and crossover make new untrusted children and leave parents unchanged', () => {
  const a = compilePolicy(P, variantOptionSets(1, 2)[0]).bytes;
  const b = compilePolicy(P, variantOptionSets(1, 2)[1]).bytes;
  const before = Buffer.from(a).toString('hex');
  for (const op of MUTATIONS) {
    const m = mutate(a, 8, { op, seed: 3 });
    assert.equal(m.trusted, false); assert.equal(m.verificationRequired, true);
  }
  const x = crossover(a, b, 8, { seed: 2 });
  assert.equal(x.trusted, false); assert.equal(x.parents.length, 2);
  assert.equal(Buffer.from(a).toString('hex'), before);
  assert.deepEqual(mutate(a, 8, { op: 'swap-operands', seed: 3 }).netlistSha256, mutate(a, 8, { op: 'swap-operands', seed: 3 }).netlistSha256);
});

test('OS-X6 version store: promote needs Guardian eligibility and a genuine approval; rollback forces re-verification', () => {
  const clock = createClock(); const evidence = createEvidenceLog({ clock }); const human = createHumanConsole({ clock, evidence, stateDir: enrolledState() });
  const vs = createVersionStore();
  const v1 = vs.add({ netlistSha256: 'n1', specHash: 's' });
  const v2 = vs.add({ netlistSha256: 'n2', specHash: 's', parent: 1 });
  const elig = (n) => ({ decision: 'ELIGIBLE_LIVE_ACTION_DISABLED', subject: { netlistSha256: n } });
  const ok = human.approve({ by: 'Test Operator', scope: 'promotion', subject: 'n1' });
  const check = (a, s) => human.verify(a, { scope: 'promotion', subject: s });
  assert.equal(vs.promote(v1.version, { guardianDecision: elig('n1'), approvalCheck: check(ok, 'n1') }).ok, false);
  vs.markVerified(1, 'r1'); vs.markVerified(2, 'r2');
  assert.equal(vs.promote(1, { guardianDecision: { decision: 'BLOCKED' }, approvalCheck: check(ok, 'n1') }).ok, false);
  assert.equal(vs.promote(1, { guardianDecision: elig('n1'), approvalCheck: { ok: false, reason: 'none' } }).ok, false);
  const p1 = vs.promote(1, { guardianDecision: elig('n1'), approvalCheck: check(ok, 'n1') });
  assert.equal(p1.ok, true); assert.match(p1.live, /DISABLED/);
  const ok2 = human.approve({ by: 'Test Operator', scope: 'promotion', subject: 'n2' });
  vs.promote(v2.version, { guardianDecision: elig('n2'), approvalCheck: check(ok2, 'n2') });
  assert.equal(vs.rollback(1, { approvalCheck: { ok: false } }).ok, false);
  const rb = human.approve({ by: 'Test Operator', scope: 'rollback', subject: 1 });
  const r = vs.rollback(1, { approvalCheck: human.verify(rb, { scope: 'rollback', subject: 1 }) });
  assert.equal(r.ok, true); assert.equal(r.reverifyRequired, true); assert.equal(vs.active(), 1);
  assert.equal(vs.get(1).reverifyRequired, true);
  assert.ok(vs.history().every((h, i) => i === 0 || h.hash));
});
