// Testnet-only mode: isolated from production, refuses mainnet chains, cannot enable production.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEM_TRANSFER_CONFIG, evaluateConfig, configDigest, REFUSED_MAINNET_CHAINS, PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, isRefusedMainnet } from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../../src/wallet/testnet-config.js';
import { createWalletConnection } from '../../src/wallet/connection.js';
import { verifyRecipient, inspectAllowlistDocument } from '../../src/wallet/verification.js';
import { preflightTransfer, createUserConfirmation, submitConfirmedTransfer } from '../../src/wallet/transfer.js';
import { selectorOf } from '../../src/core/keccak.js';
import { NETWORKS } from '../../src/core/networks.js';
import { mockProvider, mockReader, walletEntry, registryConfig, allowlistConfig, testKey, signedDoc, withReview, forbidNetwork, NOW, MOCK_CHAIN, GOOD, TOKEN, REGISTRY_CODE, REGISTRY_CODE_HASH } from './mocks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());
const deps = { now: () => NOW };

test('production (mainnet) transfers are disabled in code, even with a complete, reviewed, enabled config', async () => {
  assert.equal(PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, false);
  assert.equal(BEM_TRANSFER_CONFIG.mode, 'production');
  assert.equal(BEM_TRANSFER_CONFIG.transfers.enabled, false);
  const prod = withReview({ ...registryConfig(), mode: 'production', network: undefined });
  const e = evaluateConfig(prod);
  assert.equal(e.status, 'PRODUCTION_DISABLED_IN_CODE');
  assert.equal(e.transfersEnabled, false);
  const p = mockProvider();
  const connection = createWalletConnection(walletEntry(p));
  await connection.connect();
  const r = await preflightTransfer({ config: prod, connection, recipient: GOOD, amount: '1', deps });
  assert.equal(r.code, 'TRANSFERS_DISABLED');
  assert.ok(!p.methods().some((m) => /send|sign|estimate/i.test(m)));
  // no mode, an unknown mode, or a mode-like flag is not a way in
  for (const mode of [undefined, 'staging', 'TESTNET', 'mainnet', 'production ']) assert.equal(evaluateConfig(withReview({ ...registryConfig(), mode })).transfersEnabled, false, String(mode));
});

test('shipped testnet config: BSC Testnet (97), deployed TMTEST filled after verification; owner allowlist key and hosted URL filled; testnet transfers enabled and owner-reviewed (2026-12-20)', () => {
  const t = BEM_TESTNET_CONFIG;
  assert.equal(t.mode, 'testnet');
  assert.deepEqual({ ...t.network }, { name: 'BSC Testnet', isTestnet: true, officialSource: 'https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/' });
  assert.equal(t.token.chainId, 97); assert.equal(t.token.nativeSymbol, 'tBNB');
  assert.equal(t.token.kind, 'owner-test-token-not-bem'); assert.equal(t.token.symbol, 'TMTEST'); assert.equal(t.token.decimals, 8);
  assert.ok(!isRefusedMainnet(97));
  // Deployed by the owner on 2026-12-20 and source-verified on BscScan Testnet before these were filled.
  assert.equal(t.token.contract, '0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef');
  assert.equal(t.verification.tokenContract, t.token.contract);
  assert.equal(t.token.source, 'https://testnet.bscscan.com/address/0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF#code');
  // Owner's Ed25519 PUBLIC key and hosted allowlist URL, filled on 2026-12-20 (the private key never left the owner's machine).
  assert.equal(t.verification.publicKeyHex, '0xdffbcc428022a16317322fc339e7cbcd30a8d60d4294786401e3cd9fd210e31c');
  assert.deepEqual([...t.verification.documentUrls], ['https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json']);
  assert.equal(t.ownerReview.reviewedOn, '2026-12-20');
  assert.equal(t.ownerReview.configDigest, configDigest(t));
  assert.equal(t.verification.kind, 'signed-allowlist'); assert.equal(t.verification.chainId, 97);
  assert.equal(t.transfers.enabled, true);
  assert.ok(Object.isFrozen(t) && Object.isFrozen(t.network) && Object.isFrozen(t.token) && Object.isFrozen(t.verification));
  const e = evaluateConfig(t);
  assert.equal(e.status, 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS');
  assert.equal(e.transfersEnabled, true);
  assert.deepEqual([...e.missing], []);
  // Any edit after the review turns it off again.
  assert.equal(evaluateConfig({ ...t, verification: { ...t.verification, minSequence: 2 } }).transfersEnabled, false);
  assert.equal(e.problems.length, 0);
});

test('testnet mode refuses mainnet chain IDs (1, 56, 196) even when reviewed and enabled', async () => {
  assert.deepEqual(REFUSED_MAINNET_CHAINS.map((c) => c.chainId), [1, 56, 196]);
  for (const n of Object.values(NETWORKS).filter((x) => x.live)) assert.ok(isRefusedMainnet(n.chainId), n.key);
  assert.ok(REFUSED_MAINNET_CHAINS.every((c) => c.source.length > 10));
  for (const id of [1, 56, 196]) {
    const cfg = registryConfig({ top: { token: { symbol: 'BEM', chainId: id, contract: TOKEN, decimals: 18, source: 'x' } }, verification: { chainId: id } });
    const e = evaluateConfig(cfg);
    assert.equal(e.status, 'MAINNET_CHAIN_REFUSED', String(id));
    assert.equal(e.transfersEnabled, false);
    const v = await verifyRecipient({ config: cfg, chainId: id, recipient: GOOD, deps: { now: () => NOW, walletReader: mockReader({ chainId: id }) } });
    assert.equal(v.status, 'CHAIN_MISMATCH');
    assert.equal(v.eligible, false);
  }
});

test('a wallet on a mainnet chain is refused in testnet mode before any check or send', async () => {
  const p = mockProvider({ chainId: 1 });
  const connection = createWalletConnection(walletEntry(p), { expectedChainId: MOCK_CHAIN });
  await connection.connect();
  const n = p.calls.length;
  const r = await preflightTransfer({ config: registryConfig(), connection, recipient: GOOD, amount: '1', deps });
  assert.equal(r.code, 'MAINNET_CHAIN_REFUSED');
  assert.equal(p.calls.length, n);
});

test('testnet values must not overlap production values', () => {
  const prod = { ...BEM_TRANSFER_CONFIG, token: { ...BEM_TRANSFER_CONFIG.token, chainId: MOCK_CHAIN, contract: TOKEN }, verification: { registry: registryConfig().verification.registry } };
  const e = evaluateConfig(registryConfig(), { production: prod });
  assert.equal(e.transfersEnabled, false);
  for (const re of [/chain ID equals the production/, /token contract equals the production/, /registry equals the production/]) assert.match(e.problems.join('\n'), re);
  const key = testKey(40);
  const prodKey = { ...BEM_TRANSFER_CONFIG, verification: { publicKeyHex: key.publicKeyHex } };
  assert.match(evaluateConfig(allowlistConfig(key), { production: prodKey }).problems.join(), /separate test key/);
});

test('a testnet review cannot be reused for production: the digest covers the mode', () => {
  const t = registryConfig();
  assert.equal(evaluateConfig(t).transfersEnabled, true);
  const asProd = { ...t, mode: 'production' };
  assert.notEqual(configDigest(asProd), t.ownerReview.configDigest);
  assert.equal(evaluateConfig(asProd).status, 'PRODUCTION_DISABLED_IN_CODE');
  assert.equal(evaluateConfig(withReview(asProd)).transfersEnabled, false, 'even a fresh review of the same values in production mode');
});

test('testnet end to end with mocks: verified recipient, preview, trusted click, one wallet request', async () => {
  const p = mockProvider();
  const config = registryConfig();
  const connection = createWalletConnection(walletEntry(p), { expectedChainId: MOCK_CHAIN });
  await connection.connect();
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  assert.equal(prepared.mode, 'testnet');
  assert.equal(prepared.networkName, 'BSC Testnet');
  const r = await submitConfirmedTransfer({ prepared, confirmation: createUserConfirmation(prepared, { type: 'click', isTrusted: true }), config, connection, deps });
  assert.equal(r.status, 'SUBMITTED_BY_WALLET');
  assert.equal(p.calls.filter((c) => c.method === 'eth_sendTransaction').length, 1);
});

test('owner tools run offline: selector, code hash, canonical payload, public key, signature and allowlist check', async () => {
  const run = (...args) => { try { return { code: 0, out: execFileSync(process.execPath, ['scripts/wallet-tools.js', ...args], { cwd: ROOT, stdio: 'pipe' }).toString() }; } catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; } };
  assert.equal(run('selector', 'isApprovedRecipient(address)').out.trim(), selectorOf('isApprovedRecipient(address)'));
  assert.equal(run('selector', 'bad(uint256)').code, 2);
  const dir = mkdtempSync(join(tmpdir(), 'tm-wallet-'));
  try {
    writeFileSync(join(dir, 'code.hex'), REGISTRY_CODE + '\n');
    assert.equal(run('codehash', join(dir, 'code.hex')).out.trim(), REGISTRY_CODE_HASH);
    writeFileSync(join(dir, 'p.json'), JSON.stringify({ sequence: 1, chainId: 2, recipients: [] }));
    assert.equal(run('allowlist-payload', join(dir, 'p.json'), join(dir, 'p.bin')).code, 0);
    assert.equal(readFileSync(join(dir, 'p.bin'), 'utf8'), '{"chainId":2,"recipients":[],"sequence":1}');
    const kp = generateKeyPairSync('ed25519');
    writeFileSync(join(dir, 'pub.pem'), kp.publicKey.export({ type: 'spki', format: 'pem' }));
    writeFileSync(join(dir, 'priv.pem'), kp.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    assert.equal(run('pubkey-hex', join(dir, 'pub.pem')).out.trim(), '0x' + Buffer.from(kp.publicKey.export({ format: 'jwk' }).x, 'base64url').toString('hex'));
    const refused = run('pubkey-hex', join(dir, 'priv.pem'));
    assert.equal(refused.code, 2, 'a private key file is refused');
    assert.doesNotMatch(refused.out, /[0-9a-f]{64}/, 'nothing from the private key is printed');
    writeFileSync(join(dir, 'sig.bin'), Buffer.alloc(64, 7));
    assert.equal(run('sig-hex', join(dir, 'sig.bin')).out.trim(), '0x' + '07'.repeat(64));
    writeFileSync(join(dir, 'short.bin'), Buffer.alloc(10));
    assert.equal(run('sig-hex', join(dir, 'short.bin')).code, 2);
    writeFileSync(join(dir, 'doc.json'), '{}');
    const c = run('check-allowlist', join(dir, 'doc.json'));
    assert.equal(c.code, 3, 'a document that is not a signed allowlist is never VALID');
    assert.match(c.out, /UNTRUSTED/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const key = testKey(41);
  const cfg = allowlistConfig(key);
  assert.equal((await inspectAllowlistDocument({ docText: signedDoc(key), config: cfg, nowMs: NOW })).status, 'VALID');
  assert.equal((await inspectAllowlistDocument({ docText: signedDoc(testKey(42)), config: cfg, nowMs: NOW })).status, 'UNTRUSTED');
  assert.equal((await inspectAllowlistDocument({ docText: signedDoc(key, { expiresAt: '2026-12-19T11:00:00Z' }), config: cfg, nowMs: NOW })).status, 'STALE');
});

test('config status commands: production always reports disabled in code; testnet reports owner-reviewed user-confirmed testnet transfers', () => {
  const run = (...a) => { try { return { code: 0, out: execFileSync(process.execPath, ['scripts/wallet-config.js', ...a], { cwd: ROOT, stdio: 'pipe' }).toString() }; } catch (e) { return { code: e.status, out: String(e.stdout) }; } };
  const p = run();
  assert.equal(p.code, 3);
  assert.match(p.out, /PRODUCTION_DISABLED_IN_CODE/);
  assert.doesNotMatch(p.out, /owner value needed/);
  const t = run('--testnet');
  assert.equal(t.code, 0);
  assert.doesNotMatch(t.out, /owner value needed/);
  assert.match(t.out, /Status: ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS/);
  assert.match(t.out, /Owner review matches: yes/);
  assert.match(t.out, /Verification source ready: yes/);
  assert.match(t.out, /Accepted test networks \(only these\): 97 \(BSC Testnet, tBNB\)/);
  assert.match(t.out, /Refused mainnet chain IDs: 1 \(Ethereum mainnet\), 56 \(BNB Smart Chain\), 196 \(X Layer\)/);
});

test('testnet page is separate, marked TESTNET ONLY and picks only between the two fixed configs', () => {
  const html = readFileSync(join(ROOT, 'src', 'web', 'wallet-testnet.html'), 'utf8');
  assert.match(html, /<body data-wallet-mode="testnet">/);
  assert.match(html, /TESTNET ONLY/);
  // Two module scripts only: the wallet UI and the display-only label translator (src/web/wallet-i18n.js).
  assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script type="module" src="/src/wallet/ui.js">', '<script type="module" src="/src/web/wallet-i18n.js">']);
  assert.match(html, /<script type="module" src="\/src\/wallet\/ui\.js"><\/script>/);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(readFileSync(join(ROOT, 'src', 'web', 'wallet.html'), 'utf8'), /data-wallet-mode/);
  const ui = readFileSync(join(ROOT, 'src', 'wallet', 'ui.js'), 'utf8');
  assert.match(ui, /const config = mode === 'testnet' \? BEM_TESTNET_CONFIG : BEM_TRANSFER_CONFIG;/);
  assert.doesNotMatch(ui, /location\.(search|hash)|URLSearchParams/, 'no URL parameter can choose or change a config');
});
