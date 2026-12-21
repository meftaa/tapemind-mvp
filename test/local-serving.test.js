// The packaged HTTP entry point is local even when the parent shell carries old preview settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAppServer } from '../scripts/serve.js';

test('local HTTP entry point pins the loopback address without shell overrides', () => {
  const code = readFileSync(new URL('../scripts/serve.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /process\.env\.(HOST|ALLOWED_HOSTS)\b/);
  assert.match(code, /\.listen\(PORT, '127\.0\.0\.1',/);
});

test('local server checks its actual port and origin for pages and OS data', async (t) => {
  const server = createAppServer();
  t.after(() => server.close());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const host = '127.0.0.1:' + port;
  function read(path, headers) {
    return new Promise((resolve, reject) => {
      get({ hostname: '127.0.0.1', port, path, headers, agent: false }, (res) => {
        res.resume();
        resolve(res);
      }).on('error', reject);
    });
  }
  for (const path of ['/src/web/wallet-testnet.html', '/src/web/wallet.html', '/api/os/overview']) {
    const response = await read(path, { Origin: 'http://' + host });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['cross-origin-resource-policy'], 'same-origin');
    assert.equal(response.headers['access-control-allow-origin'], undefined);
    assert.match(response.headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.match(response.headers['content-security-policy'], /script-src 'self'/);
    assert.equal((await read(path, { Origin: 'null' })).statusCode, 403);
    assert.equal((await read(path, { Origin: 'https://other.invalid' })).statusCode, 403);
    assert.equal((await read(path, { Host: 'localhost:0' })).statusCode, 421);
    assert.equal((await read(path, { Host: 'other.invalid' })).statusCode, 421);
  }
});
