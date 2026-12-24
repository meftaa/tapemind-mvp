// Mock/live separation and read-only guarantees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSession } from '../src/core/session.js';
import { NETWORKS } from '../src/core/networks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const listJs = (dir) => {
  const files = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
  walk(dir);
  return files;
};

test('live networks never use the mock node and mock never uses a real URL', () => {
  assert.throws(() => createSession({ network: 'bsc', rpcUrl: 'mock://tapemind-fixtures' }));
  const m = createSession({ network: 'mock', rpcUrl: 'https://bsc-dataseed.bnbchain.org' });
  assert.equal(m.rpc.url, 'mock://tapemind-fixtures');
  assert.ok(m.mockFetch);
  const l = createSession({ network: 'bsc', fetchImpl: async () => { throw new Error('no network in tests'); } });
  assert.equal(l.mockFetch, null);
  assert.equal(l.rpc.url, NETWORKS.bsc.defaultRpc);
});

test('mock addresses can never collide with live addresses', () => {
  const live = [NETWORKS.bsc, NETWORKS.xlayer].flatMap((n) => [n.factory, n.circuitBeacon, n.circuitImplementation, n.factoryImplementation]);
  for (const a of [NETWORKS.mock.factory, NETWORKS.mock.circuitBeacon, NETWORKS.mock.circuitImplementation]) assert.ok(!live.includes(a));
  assert.notEqual(NETWORKS.mock.chainId, 56); assert.notEqual(NETWORKS.mock.chainId, 196);
});

test('network table has expected primary-source values', () => {
  assert.equal(NETWORKS.bsc.chainId, 56);
  assert.equal(NETWORKS.xlayer.chainId, 196);
  assert.equal(NETWORKS.bsc.factory, '0x68224f668083c29e9800be2a646d42d18cedf7e2');
  assert.equal(NETWORKS.xlayer.factory, '0x1f09daefa827f02cbb40967cc91b259763760761');
});

test('source tree permits only isolated account login outside the separate wallet feature', () => {
  const files = [...listJs(join(ROOT, 'src')), ...listJs(join(ROOT, 'bin'))];
  assert.ok(files.length >= 15, `expected the source tree to be scanned, found ${files.length} files`);
  const banned = /eth_sendRawTransaction|eth_sendTransaction|personal_sign|eth_signTypedData|privateKey|mnemonic|seed ?phrase|signTransaction|window\.ethereum|eth_requestAccounts/i;
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    if (f.endsWith('rpc.js')) continue; // the allow-list file names nothing outside it
    if (f.endsWith('secret-words.js')) continue; // detection-only pattern list (refuse/flag); checked by test/os/secret-words.test.js
    if (f.includes(join('src', 'wallet') + sep)) continue; // the separate wallet feature; its own narrower rules are in test/wallet/separation.test.js
    if(f===join(ROOT,'src','web','account-wallet.js')){
      // Only the login client can request an address and sign the verified SIWE challenge.
      const methods=[...src.matchAll(/['"](personal_sign|eth_requestAccounts)['"]/g)];
      assert.deepEqual(methods.map(m=>m[1]).sort(),['eth_requestAccounts','personal_sign']);
      assert.doesNotMatch(src.replace('window.ethereum','').replace(/['"](?:personal_sign|eth_requestAccounts)['"]/g,''),banned);
      assert.doesNotMatch(src,/eth_sign\b|wallet_switchEthereumChain|wallet_addEthereumChain|wallet_requestPermissions|0x095ea7b3/);
      continue;
    }
    assert.ok(!banned.test(src), f);
  }
});

test('file paths come from fileURLToPath, never from URL.pathname (Windows-safe)', () => {
  // A file URL's pathname is "/C:/..." on Windows, which is not a usable file path.
  const files = ['src', 'bin', 'scripts', 'test'].flatMap((d) => listJs(join(ROOT, d)));
  assert.ok(files.length >= 30, `expected the whole tree to be scanned, found ${files.length} files`);
  const bad = /import\.meta\.url\)\s*\.pathname/;
  for (const f of files) assert.ok(!bad.test(readFileSync(f, 'utf8')), f);
});
