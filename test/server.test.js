import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePath, createAppServer, hostAllowed } from '../scripts/serve.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('static server only serves the UI and src/examples files', () => {
  assert.equal(resolvePath('/'), join(ROOT, 'src', 'web', 'index.html'));
  assert.equal(resolvePath('/index.html'), join(ROOT, 'src', 'web', 'index.html'));
  assert.equal(resolvePath('/src/core/verify.js'), join(ROOT, 'src', 'core', 'verify.js'));
  assert.equal(resolvePath('/examples/specs/and2.json'), join(ROOT, 'examples', 'specs', 'and2.json'));
  const inside = (p, dir) => { const r = relative(join(ROOT, dir), p); return r !== '' && !r.startsWith('..') && !isAbsolute(r); };
  assert.ok(inside(resolvePath('/src/web/app.js'), 'src'));
  for (const bad of ['/package.json', '/../etc/passwd', '/src/../package.json', '/%2e%2e/package.json', '/fixtures/tap02-vectors.json', '/src%00/x.js', '/.git/config', '/src%5C..%5Cpackage.json', '/scripts/serve.js', '/test/server.test.js']) assert.equal(resolvePath(bad), null, bad);
});

test('server sends a strict CSP and refuses writes', async () => {
  const srv = createAppServer();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const res = await fetch(base + '/');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
    assert.match(await res.text(), /Verify circuit/);
    assert.equal((await fetch(base + '/', { method: 'POST' })).status, 405);
    assert.equal((await fetch(base + '/package.json')).status, 404);
  } finally { srv.close(); }
});

test('CLI: mock verification exits 3 (never 0) and live input errors exit 2', () => {
  const run = (args) => { try { execFileSync(process.execPath, ['bin/tapemind.js', ...args], { cwd: ROOT, stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
  assert.equal(run(['verify', '--network', 'mock', '--scenario', 'nand', '--quiet']), 3);
  assert.equal(run(['verify', '--network', 'bsc', '--processor', '0x12', '--circuit', '1', '--spec', 'NAND2', '--rpc', 'http://not-https.example']), 2);
  assert.equal(run(['verify', '--network', 'mock', '--scenario', 'nope']), 2);
  assert.equal(run(['help']), 0);
});

test('Host header check: loopback by default, opt-in names only', () => {
  assert.ok(hostAllowed('127.0.0.1:5173', { bound: '127.0.0.1', extra: [] }));
  assert.ok(hostAllowed('localhost:5173', { bound: '127.0.0.1', extra: [] }));
  assert.ok(!hostAllowed('evil.example:5173', { bound: '127.0.0.1', extra: [] }));
  assert.ok(!hostAllowed('preview.example', { bound: '0.0.0.0', extra: [] }));
  assert.ok(hostAllowed('preview.example', { bound: '0.0.0.0', extra: ['preview.example'] }));
  assert.ok(!hostAllowed(undefined, {}));
});

test('npm test runs every test/*.test.js file without relying on glob expansion', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.test, 'node scripts/run-tests.js');
  assert.doesNotMatch(pkg.scripts.test, /\*/);
  const runner = readFileSync(join(root, 'scripts/run-tests.js'), 'utf8');
  assert.match(runner, /endsWith\('\.test\.js'\)/);
  const files = readdirSync(join(root, 'test'));
  assert.ok(files.includes('helpers.js') && !files.includes('helpers.test.js'), 'helpers.js is not a test file');
});

test('local media and sample board load without enabling publication', async () => {
  const { assess } = await import('../src/web/builder.js');
  const { createHash } = await import('node:crypto');
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const [ext, type] of [['webm', 'video/webm'], ['webp', 'image/webp']]) {
      const media = await fetch(base+'/src/web/forge.'+ext, { method: 'HEAD' });
      assert.equal(media.status, 200);
      assert.equal(media.headers.get('content-type'), type);
      assert.match(media.headers.get('content-security-policy'), /media-src 'self'/);
    }
    const board = base+'/api/community';
    const {localOnly, items} = await (await fetch(board)).json();
    assert.equal(localOnly, true);
    const entries = items.filter(item => item.kind === 'design');
    assert.ok(entries.length > 0);
    for (const entry of entries) {
      const { design } = await (await fetch(board+'?id='+entry.id)).json();
      assert.equal(createHash('sha256').update(JSON.stringify(design)).digest('hex'), entry.id);
      const check = assess(design, entry.task === 'invert' ? 'NOT' : entry.task.toUpperCase());
      assert.equal(check.outputDepth, entry.depth);
      assert.deepEqual(check.mismatches, []);
    }
    assert.equal((await fetch(board+'?id=unknown')).status, 404);
    assert.equal((await fetch(board, {method:'POST'})).status, 405);
  } finally { server.close(); }
});
