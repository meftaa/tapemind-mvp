import { randomBytes } from 'node:crypto';
// Standalone adapter check. No network, bundler or installed packages required.
import assert from 'node:assert/strict';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = mkdtempSync(join(tmpdir(), 'tapemind-functions-'));
try {
  const file = 'netlify/functions/os-api.mjs';
  const target = join(site, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
  // Load the adapter before staging its runtime files. Static imports of the OS
  // let esbuild move the registry and break paths relative to import.meta.url.
  const { default: api, config } = await import(pathToFileURL(target).href);
  assert.equal(config.path, '/api/os/*');
  const toml = readFileSync(join(root, 'netlify.toml'), 'utf8');
  const includes = toml.match(/^\s*included_files\s*=\s*\[([^\]]*)\]/m)?.[1] ?? '';
  for (const dir of ['src', 'examples', 'fixtures']) {
    assert.ok(includes.includes('"' + dir + '/**"'), 'Missing Netlify runtime files for ' + dir);
    cpSync(join(root, dir), join(site, dir), { recursive: true });
  }
  assert.ok(includes.includes('"docs/role-matrix.json"'), 'Missing Netlify role matrix');
  mkdirSync(join(site, 'docs'));
  copyFileSync(join(root, 'docs/role-matrix.json'), join(site, 'docs/role-matrix.json'));
  copyFileSync(join(root, 'package.json'), join(site, 'package.json'));
  const key = randomBytes(32).toString('hex');
  process.env.TAPEMIND_OS_API_KEY = key;
  assert.equal((await api(new Request('http://localhost/api/os/overview'))).status,401);
  const get = async (path, method = 'GET') => api(new Request('http://localhost/api/os/' + path, { method, headers: { 'x-api-key': key } }));
  for (const path of ['overview','roles','eval-spend-cap?amount=9&cap=12','gate3-demo','gate4-demo','gate5-demo','gate-demo','arena','products']) {
    const res = await get(path);
    const data = await res.json();
    assert.equal(res.status, 200, path + ' ' + (data.error ?? ''));
    if (path === 'roles') assert.equal(data.count, 73);
    else if (path === 'arena') { assert.equal(data.promoted, false); assert.equal(data.selected, null); }
    else assert.equal(data.liveActions, 'DISABLED');
    if (path === 'gate3-demo') {
      assert.equal(data.operatorMode, 'SIMULATED_ONLY');
      assert.equal(data.overallStatus, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    }
    if (path === 'overview') {
      assert.equal(data.counts.testsPassing, 1185);
      assert.equal(data.counts.roles, 73);
    }
    if (path.startsWith('eval-spend-cap')) assert.equal(data.nandAllow, 1);
    console.log(path, res.status, data.liveActions ?? data.count);
  }
  assert.equal((await get('overview', 'POST')).status, 405);
  assert.equal((await get('overview', 'HEAD')).status, 200);
  assert.equal((await get('overview', 'HEAD')).body, null);
  console.log('POST rejected and HEAD has no body.');
} finally {
  rmSync(site, { recursive: true, force: true });
}
