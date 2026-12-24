// The wallet feature is separate and least-privilege. These static checks keep it that way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capabilityProblems, LIVE_CAPABILITIES } from '../../src/os/kernel/permissions.js';
import { resolvePath } from '../../scripts/serve.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WALLET = join(ROOT, 'src', 'wallet') + sep;
const listJs = (dir) => {
  const out = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) out.push(p); } };
  walk(dir); return out;
};
const all = [...listJs(join(ROOT, 'src')), ...listJs(join(ROOT, 'bin')), ...listJs(join(ROOT, 'scripts'))];
const walletFiles = all.filter((f) => f.startsWith(WALLET));
const others = all.filter((f) => !f.startsWith(WALLET));
const read = (f) => readFileSync(f, 'utf8');
const rel = (f) => f.slice(ROOT.length + 1);

test('wallet feature files exist and nothing outside src/wallet imports them (circuit verification, Arena and OS stay wallet-free)', () => {
  assert.deepEqual(walletFiles.map((f) => f.slice(WALLET.length)).sort(), ['address.js', 'allowlist-build.js', 'config.js', 'connection.js', 'providers.js', 'testnet-config.js', 'transfer.js', 'ui.js', 'verification.js', 'view.js']);
  assert.ok(others.length > 120, `expected the whole tree to be scanned, found ${others.length}`);
  // The two offline owner tools may import wallet modules; nothing else may.
  const ownerTools = new Set([join(ROOT, 'scripts', 'wallet-config.js'), join(ROOT, 'scripts', 'wallet-tools.js')]);
  for (const f of others) {
    if (ownerTools.has(f)) { assert.doesNotMatch(read(f), /fetch\(|createRpcClient|connection\.js|transfer\.js|providers\.js|privateKey/, rel(f)); continue; }
    assert.doesNotMatch(read(f), /(from\s+|import\s*\()\s*['"][^'"]*\/wallet\//, rel(f));
  }
});

test('wallet code imports only its own modules and four core helpers (keccak, hex, read-only rpc, network table)', () => {
  const allowed = new Set(['../core/keccak.js', '../core/hex.js', '../core/rpc.js', '../core/networks.js']);
  for (const f of walletFiles) {
    for (const m of read(f).matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      assert.ok(spec.startsWith('./') || allowed.has(spec), `${rel(f)} imports ${spec}`);
    }
  }
});

test('wallet code never signs by itself, asks for keys, switches chains, adds permissions, approves tokens, stores, logs or schedules', () => {
  const banned = /personal_sign|eth_sign\b|eth_signTypedData|eth_signTransaction|eth_sendRawTransaction|signTransaction|privateKey|mnemonic|seed ?phrase|keystore|wallet_switchEthereumChain|wallet_addEthereumChain|wallet_requestPermissions|wallet_revokePermissions|wallet_watchAsset|0x095ea7b3|\bapprove\s*\(|increaseAllowance|setTimeout|setInterval|requestIdleCallback|localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|console\.|innerHTML|outerHTML|insertAdjacentHTML|\beval\s*\(|new Function/;
  for (const f of walletFiles) assert.doesNotMatch(read(f), banned, rel(f));
});

test('the only send request in the whole tree is the one in submitConfirmedTransfer; account access is limited to connect and SIWE login', () => {
  const sendSites = all.flatMap((f) => [...read(f).matchAll(/eth_sendTransaction/g)].map(() => rel(f)));
  const transfer = read(join(WALLET, 'transfer.js'));
  const codeSends = [...transfer.matchAll(/method:\s*'eth_sendTransaction'/g)];
  assert.equal(codeSends.length, 1, 'one send call in code');
  const fnStart = transfer.indexOf('export async function submitConfirmedTransfer');
  assert.ok(fnStart > 0 && transfer.indexOf("method: 'eth_sendTransaction'") > fnStart, 'the send call sits inside submitConfirmedTransfer');
  assert.ok(sendSites.every((s) => s === rel(join(WALLET, 'transfer.js'))), sendSites.join());
  const reqSites = all.filter((f) => /eth_requestAccounts/.test(read(f))).map(rel);
  assert.deepEqual(reqSites.sort(), [rel(join(WALLET, 'connection.js')), rel(join(ROOT,'src','web','account-wallet.js'))].sort());
  const rawUsers = all.filter((f) => /rawProviderOf/.test(read(f))).map(rel).sort();
  assert.deepEqual(rawUsers, [rel(join(WALLET, 'connection.js')), rel(join(WALLET, 'transfer.js'))]);
  assert.equal([...transfer.matchAll(/raw\.request\(/g)].length, 1, 'one wallet request in the send path, no retry loop');
});

test('no role or agent can hold a wallet, signing, transaction or funds capability', () => {
  for (const c of ['live.wallet', 'live.sign', 'live.tx', 'live.funds', 'live.payment', 'live.endpoint_rotate']) {
    assert.ok(LIVE_CAPABILITIES.includes(c), c);
    assert.ok(capabilityProblems([c]).length > 0, c);
  }
  const rolesDir = join(ROOT, 'src', 'os', 'roles');
  for (const d of readdirSync(rolesDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const m = JSON.parse(readFileSync(join(rolesDir, d.name, 'manifest.json'), 'utf8'));
    assert.ok(!m.permissions.can.some((c) => c.startsWith('live.')), d.name);
  }
});

test('wallet page: separate from the verifier page, no inline script or handlers, served by the existing static server', () => {
  const html = read(join(ROOT, 'src', 'web', 'wallet.html'));
  assert.match(html, /<script type="module" src="\/src\/wallet\/ui\.js"><\/script>/);
  // Two module scripts only: the wallet UI and the display-only label translator (src/web/wallet-i18n.js).
  assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script type="module" src="/src/wallet/ui.js">', '<script type="module" src="/src/web/wallet-i18n.js">']);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(read(join(ROOT, 'src', 'web', 'index.html')), /wallet\/ui\.js/);
  assert.doesNotMatch(read(join(ROOT, 'src', 'web', 'app.js')), /wallet/i);
  assert.equal(resolvePath('/src/web/wallet.html'), join(ROOT, 'src', 'web', 'wallet.html'));
  assert.equal(resolvePath('/src/wallet/ui.js'), join(ROOT, 'src', 'wallet', 'ui.js'));
  const ui = read(join(WALLET, 'ui.js'));
  assert.match(ui, /createUserConfirmation\(p, event/);
  assert.equal([...ui.matchAll(/submitConfirmedTransfer\(/g)].length, 1, 'one send path in the UI');
  assert.ok(ui.indexOf('submitConfirmedTransfer(') > ui.indexOf("$('btnConfirm').addEventListener('click'"), 'the send happens only in the confirm-button click handler');
});
