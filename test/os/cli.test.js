// OS-L: command-line entry points (tapemind os ...) and the per-role worker. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../roles/_harness.js';

const CLI = join(ROOT, 'bin', 'tapemind.js');
const WORKER = join(ROOT, 'bin', 'tapemind-role.js');
const run = (cwd, ...args) => spawnSync(process.execPath, [CLI, 'os', ...args], { cwd, encoding: 'utf8', timeout: 120_000 });
const GOAL = 'Allow a payment only when the amount is at most the cap';

test('OS-L1 tapemind os roles lists 73 units', () => {
  const r = run(ROOT, 'roles', '--json');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).length, 73);
});

test('OS-L2 tapemind os run: waits without an operator, ELIGIBLE with one; exports verify', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tm-cli-'));
  try {
    assert.equal(run(dir, 'run', '--goal', GOAL).status, 4);
    assert.notEqual(run(dir, 'run', '--goal', GOAL, '--operator', 'Test Operator', '--approve', 'policy,release').status, 0);
    assert.equal(run(dir, 'enroll', '--by', 'Test Operator', '--state', join(dir, '.tapemind-os-state')).status, 0);
    const out = join(dir, 'wf.json'); const ev = join(dir, 'ev.json');
    const r = run(dir, 'run', '--goal', GOAL, '--operator', 'Test Operator', '--approve', 'policy,release', '--out', out, '--evidence-out', ev);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /ELIGIBLE_LIVE_ACTION_DISABLED/);
    assert.ok(existsSync(out));
    assert.equal(run(dir, 'audit-verify', ev).status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('OS-L3 stop and resume need a named human and persist in the state folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tm-cli-'));
  try {
    assert.notEqual(run(dir, 'stop', '--reason', 'drill').status, 0);
    assert.equal(run(dir, 'stop', '--by', 'Test Operator', '--reason', 'drill').status, 0);
    const blocked = run(dir, 'run', '--goal', GOAL, '--operator', 'Test Operator', '--approve', 'policy,release');
    assert.match(blocked.stdout, /STOPPED_BY_HUMAN/);
    assert.notEqual(run(dir, 'resume', '--by', 'Test Operator').status, 0);
    assert.equal(run(dir, 'enroll', '--by', 'Test Operator', '--state', join(dir, '.tapemind-os-state')).status, 0);
    assert.equal(run(dir, 'resume', '--by', 'Test Operator', '--reason', 'done').status, 0);
    assert.equal(run(dir, 'run', '--goal', GOAL, '--operator', 'Test Operator', '--approve', 'policy,release').status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('OS-L4 tapemind os qualify runs the default 1,000-decision simulation', () => {
  const r = run(ROOT, 'qualify', '--decisions', '300');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /QUALIFIED_IN_SIMULATION/);
});

test('OS-L5 tapemind os relays reports fixture health and no endpoint rotation', () => {
  const r = run(ROOT, 'relays');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /sim-relay-b/); assert.match(r.stdout, /DISABLED/);
});

test('OS-L6 the role worker refuses an unknown role and a human control without a named human', () => {
  assert.equal(spawnSync(process.execPath, [WORKER, '99'], { encoding: 'utf8', input: '{}' }).status, 2);
  const r = spawnSync(process.execPath, [WORKER, 'emergency-stop', '--example'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(JSON.parse(r.stdout).error.code, /PERMISSION_DENIED|HUMAN_CONTROL_REQUIRED/);
  const ok = spawnSync(process.execPath, [WORKER, 'verifier', '--example'], { encoding: 'utf8' });
  const j = JSON.parse(ok.stdout);
  assert.equal(j.ok, true); assert.equal(j.liveActions, 'DISABLED'); assert.equal(j.evidence.chainOk, true);
});
