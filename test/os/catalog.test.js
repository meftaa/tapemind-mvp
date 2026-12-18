// OS-C: the 73-role catalog, manifests and registry. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROLES, ROLE_COUNT, manifestOf, dirOf } from '../../src/os/catalog.js';
import { loadRegistry, readManifest, manifestProblems, ROLES_DIR, findRole } from '../../src/os/registry.js';
import { ROOT } from '../roles/_harness.js';

test('OS-C1 exactly 73 distinct roles: 71 catalogued originals plus Verifier and Watcher', () => {
  assert.equal(ROLE_COUNT, 73); assert.equal(ROLES.length, 73);
  assert.deepEqual(ROLES.map((r) => r.id), Array.from({ length: 73 }, (_, i) => i + 1));
  assert.equal(new Set(ROLES.map((r) => r.key)).size, 73);
  assert.equal(new Set(ROLES.map((r) => manifestOf(r).unitId)).size, 73);
  assert.equal(findRole('verifier').id, 1); assert.equal(findRole('watcher').id, 2);
  assert.equal(findRole(8).key, 'emergency-stop');
});

test('OS-C2 modes and priorities match the master catalog counts', () => {
  const count = (f) => ROLES.reduce((m, r) => ({ ...m, [f(r)]: (m[f(r)] ?? 0) + 1 }), {});
  assert.deepEqual(count((r) => r.mode), { deterministic: 42, 'llm-assisted': 27, 'human-controlled': 4 });
  assert.deepEqual(count((r) => r.priority), { P0: 8, P1: 13, P2: 33, P3: 19 });
  assert.deepEqual(ROLES.filter((r) => r.mode === 'human-controlled').map((r) => r.id), [8, 59, 60, 64]);
});

test('OS-C3 the ecosystem phase is unnumbered "Later", never "Gate 6"', () => {
  for (const r of ROLES) {
    const m = manifestOf(r);
    assert.notEqual(m.gate.home, 'Gate 6'); assert.notEqual(m.gate.home, 6);
    if (r.homeGate === 'later') assert.equal(m.gate.home, 'Later (unnumbered)');
  }
  assert.ok(ROLES.filter((r) => r.homeGate === 'later').length > 0);
});

test('OS-C4 every role is a separate deployable unit with manifest, entry, tests and sandbox config', async () => {
  const dirs = readdirSync(ROLES_DIR).filter((d) => /^\d\d-/.test(d));
  assert.equal(dirs.length, 73);
  for (const r of ROLES) {
    const m = readManifest(r);
    assert.deepEqual(manifestProblems(r, m), [], r.key);
    assert.ok(existsSync(join(ROLES_DIR, dirOf(r), 'index.js')));
    assert.ok(existsSync(join(ROOT, 'test', 'roles', `${dirOf(r)}.test.js`)), `test file for ${r.key}`);
    assert.equal(m.deploy.environment, 'sandbox'); assert.equal(m.deploy.liveEnabled, false);
  }
  const reg = await loadRegistry();
  assert.equal(reg.size ?? reg.list().length, 73);
});

test('OS-C5 generated manifests are in sync with the catalog', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'gen-os-manifests.js'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('OS-C6 the 71 vs 74 wording in the sources is recorded, not resolved by inventing a role', () => {
  // Baseline numbering keeps Verifier as role 1 and Watcher as role 2; the other 71 are the catalogued originals.
  assert.equal(ROLES.filter((r) => !['verifier', 'watcher'].includes(r.key)).length, 71);
  assert.ok(!ROLES.some((r) => r.id > 73));
});

test('OS-C7 docs/ROLE_MATRIX.md and docs/role-matrix.json are generated from the built units and up to date', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'gen-role-matrix.js'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
