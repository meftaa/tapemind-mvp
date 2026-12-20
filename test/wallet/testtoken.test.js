// Owner-deployed test token (NOT BEM) and owner-signed allowlist tooling. Offline: no network, no
// chain, no wallet, no real key. The Ed25519 keys are the fixed test keys from mocks.js.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateConfig, TEST_TOKEN_KIND, KNOWN_BEM_CONTRACTS, isKnownBemContract, looksLikeBem } from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../../src/wallet/testnet-config.js';
import { verifyRecipient, inspectAllowlistDocument, SOURCE_MEANING, MEANING } from '../../src/wallet/verification.js';
import { describeVerification } from '../../src/wallet/view.js';
import { buildAllowlistPayload, assembleAllowlistDocument } from '../../src/wallet/allowlist-build.js';
import { canonicalJson, hexToBytes } from '../../src/core/hex.js';
import { NETWORKS } from '../../src/core/networks.js';
import { registryConfig, allowlistConfig, testKey, signedDoc, withReview, forbidNetwork, NOW, MOCK_CHAIN, GOOD, OTHER, TOKEN } from './mocks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOL = readFileSync(join(ROOT, 'contracts', 'TapeMindTestToken.sol'), 'utf8');
const BSC_BEM = '0x5ce033b2bfca3af30b3e8c8457deaf776a8b695a';
const XLAYER_BEM = '0x60e62efa9405d6873c5deabd4e6cc91c25363952';
let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

test('test token source: named NOT BEM, symbol TMTEST, pinned compiler, minimal ERC-20 with no owner powers', () => {
  const code = SOL.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(SOL, /^\/\/ SPDX-License-Identifier: MIT/);
  assert.match(code, /pragma solidity 0\.8\.24;/);
  assert.match(code, /string public constant name = "TapeMind Test Token - NOT BEM";/);
  assert.match(code, /string public constant symbol = "TMTEST";/);
  assert.match(code, /uint8 public constant decimals = 8;/);
  assert.ok(!looksLikeBem('TMTEST'));
  for (const fn of ['transfer(address to, uint256 value)', 'approve(address spender, uint256 value)', 'transferFrom(address from, address to, uint256 value)']) assert.ok(code.includes(`function ${fn} external returns (bool)`), fn);
  // No owner, minting after deploy, burning, pausing, upgrading, blocking, self-destruct or delegatecall.
  assert.doesNotMatch(code, /\bowner\b(?!,)|onlyOwner|Ownable|\bmint\b|\b_mint\b|\bburn\b|pause|upgrade|proxy|blacklist|blocklist|selfdestruct|delegatecall|\bcall\{|\.call\(|assembly|payable|receive\(|fallback\(/i);
  assert.equal([...code.matchAll(/\bfunction\s+(\w+)/g)].map((m) => m[1]).sort().join(), '_transfer,approve,transfer,transferFrom');
  // Fixed supply: 1,000,000 TMTEST at 8 decimals, a constant; the constructor takes no arguments.
  assert.match(code, /uint256 public constant totalSupply = 1_000_000 \* 10 \*\* 8;/);
  assert.equal(1_000_000 * 10 ** 8, 100_000_000_000_000);
  assert.match(code, /constructor\(\) \{\s*balanceOf\[msg\.sender\] = totalSupply;\s*emit Transfer\(address\(0\), msg\.sender, totalSupply\);\s*\}/);
  assert.equal([...code.matchAll(/balanceOf\[msg\.sender\] = /g)].length, 1, 'supply credited once, in the constructor');
  assert.doesNotMatch(code, /initialSupply|immutable/);
  assert.match(code, /require\(to != address\(0\)/);
  assert.match(SOL, /NOT TapeOut's BEM/);
  assert.match(SOL, /not audited/i);
});

test('testnet mode accepts only an owner-deployed test token: kind set, symbol not BEM, contract not a known BEM contract', () => {
  assert.equal(TEST_TOKEN_KIND, 'owner-test-token-not-bem');
  assert.equal(evaluateConfig(registryConfig()).status, 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS');
  const tok = registryConfig().token;
  const variant = (token, verification) => withReview({ ...registryConfig(), token: { ...tok, ...token }, ...(verification ? { verification: { ...registryConfig().verification, ...verification } } : {}) });
  for (const kind of [undefined, null, 'bem', 'BEM', 'official-bem-testnet', 'owner-test-token-not-bem ']) {
    const e = evaluateConfig(variant({ kind }));
    assert.equal(e.transfersEnabled, false, String(kind)); assert.equal(e.status, 'MISSING_OWNER_VALUES', String(kind));
    assert.ok(e.missing.some((m) => /token\.kind/.test(m)));
  }
  for (const symbol of ['BEM', 'bem', 'tBEM', 'BEMT', 'TestBem']) {
    const e = evaluateConfig(variant({ symbol }));
    assert.equal(e.status, 'INVALID', symbol); assert.equal(e.transfersEnabled, false);
    assert.ok(e.problems.some((p) => /looks like BEM/.test(p)));
  }
  assert.equal(evaluateConfig(variant({ symbol: null })).status, 'MISSING_OWNER_VALUES');
  for (const contract of [BSC_BEM, XLAYER_BEM]) {
    const e = evaluateConfig(variant({ contract }));
    assert.equal(e.status, 'INVALID', contract); assert.equal(e.transfersEnabled, false);
    assert.ok(e.problems.some((p) => /known BEM contract/.test(p)));
  }
  const key = testKey(41);
  const e = evaluateConfig(withReview({ ...allowlistConfig(key), verification: { ...allowlistConfig(key).verification, tokenContract: BSC_BEM } }));
  assert.equal(e.transfersEnabled, false);
  assert.ok(e.problems.some((p) => /known BEM contract/.test(p)));
});

test('known BEM contracts are listed only to be refused, each with a source', () => {
  assert.deepEqual(KNOWN_BEM_CONTRACTS.map((k) => k.contract), [BSC_BEM, XLAYER_BEM]);
  assert.ok(KNOWN_BEM_CONTRACTS.every((k) => k.source.length > 10 && /\(56\)|\(196\)/.test(k.chain)));
  assert.ok(isKnownBemContract('0x5CE033B2BFCA3AF30B3E8C8457DEAF776A8B695A'));
  assert.ok(!isKnownBemContract(TOKEN));
  assert.equal(NETWORKS.bsc.chainId, 56);
  // Nothing in src/ uses them for anything but refusal.
  for (const f of ['transfer.js', 'verification.js', 'connection.js', 'ui.js', 'view.js']) assert.doesNotMatch(readFileSync(join(ROOT, 'src', 'wallet', f), 'utf8'), /5ce033b2|60e62efa/i, f);
});

test('shipped testnet config names the owner-deployed test token (TMTEST, 8 decimals, NOT BEM): not a known BEM contract', () => {
  const t = BEM_TESTNET_CONFIG.token;
  assert.equal(t.kind, TEST_TOKEN_KIND); assert.equal(t.symbol, 'TMTEST'); assert.equal(t.decimals, 8);
  assert.ok(!looksLikeBem(t.symbol));
  assert.equal(t.contract, '0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef'); assert.ok(!isKnownBemContract(t.contract));
  assert.match(t.source, /^https:\/\/testnet\.bscscan\.com\/address\/0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF#code$/);
  // The config decimals match the contract source.
  assert.match(SOL, new RegExp(`uint8 public constant decimals = ${t.decimals};`));
  assert.match(SOL, new RegExp(`string public constant symbol = "${t.symbol}";`));
  assert.equal(BEM_TESTNET_CONFIG.transfers.enabled, true); // enabled for BSC Testnet only, 2026-12-20
  const e = evaluateConfig(BEM_TESTNET_CONFIG);
  assert.equal(e.transfersEnabled, true);
  assert.ok(!e.missing.some((m) => /token\.(kind|symbol|decimals|contract|source)/.test(m)));
  assert.equal(e.problems.length, 0);
});

test('a VERIFIED allowlist result says what the owner list proves and what it does not', async () => {
  const key = testKey(42);
  const r = await verifyRecipient({ config: allowlistConfig(key), chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, fetchDocument: async () => signedDoc(key) } });
  assert.equal(r.status, 'VERIFIED');
  assert.equal(r.sourceMeaning, SOURCE_MEANING['signed-allowlist']);
  assert.match(r.sourceMeaning, /proves only that the owner listed this exact address for this exact chain and token contract/);
  assert.match(r.sourceMeaning, /does not prove who controls the address, identity, KYC or that the recipient is trustworthy/);
  assert.equal(r.meaning, MEANING);
  assert.equal(describeVerification(r).sourceMeaning, r.sourceMeaning);
  const none = await verifyRecipient({ config: BEM_TESTNET_CONFIG, chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW } });
  assert.notEqual(none.status, 'VERIFIED'); assert.equal(none.eligible, false);
});

test('allowlist builder: lowercases, sorts and de-duplicates; refuses mainnet chains, BEM contracts and bad input', () => {
  const mixed = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed';
  const spec = { chainId: MOCK_CHAIN, tokenContract: TOKEN, issuer: 'owner-test-key-1', sequence: 1, issuedAt: '2026-12-20T06:00:00Z', expiresAt: '2026-12-27T06:00:00Z', recipients: [OTHER, mixed, GOOD, OTHER.toUpperCase().replace('0X', '0x')] };
  const r = buildAllowlistPayload(spec);
  assert.ok(r.ok, r.problems.join());
  assert.deepEqual(r.payload.recipients, [GOOD, OTHER, mixed.toLowerCase()].sort());
  assert.equal(r.notes.length, 1);
  assert.equal(r.bytes, canonicalJson(r.payload));
  for (const [over, re] of [
    [{ chainId: 56 }, /refused mainnet/], [{ chainId: 1 }, /refused mainnet/], [{ chainId: 196 }, /refused mainnet/], [{ chainId: 0 }, /chainId/],
    [{ tokenContract: BSC_BEM }, /known BEM contract/], [{ tokenContract: XLAYER_BEM }, /known BEM contract/], [{ tokenContract: 'nope' }, /tokenContract/],
    [{ recipients: [] }, /non-empty/], [{ recipients: ['0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed'] }, /checksum/], [{ recipients: [TOKEN] }, /token contract itself/],
    [{ recipients: ['0x0000000000000000000000000000000000000000'] }, /zero address/], [{ issuer: 'has space' }, /issuer/], [{ sequence: -1 }, /sequence/],
    [{ issuedAt: '2026-12-20 06:00' }, /issuedAt/], [{ expiresAt: '2026-12-19T06:00:00Z' }, /later than issuedAt/], [{ extra: 1 }, /unknown field/],
  ]) {
    const bad = buildAllowlistPayload({ ...spec, ...over });
    assert.equal(bad.ok, false, JSON.stringify(over)); assert.ok(bad.problems.some((p) => re.test(p)), `${JSON.stringify(over)}: ${bad.problems.join(' | ')}`);
  }
});

test('allowlist assemble + check: a document built from the owner signature verifies; a wrong or tampered one does not', async () => {
  const key = testKey(43);
  const cfg = allowlistConfig(key, { verification: { issuer: 'owner-test-key-1', minSequence: 1 } });
  const built = buildAllowlistPayload({ chainId: MOCK_CHAIN, tokenContract: TOKEN, issuer: 'owner-test-key-1', sequence: 2, issuedAt: '2026-12-19T06:00:00Z', expiresAt: '2026-12-26T06:00:00Z', recipients: [GOOD] });
  const sig = hexToBytes(key.sign(new TextEncoder().encode(built.bytes)));
  const a = assembleAllowlistDocument(built.payload, sig);
  assert.ok(a.ok);
  assert.equal(a.document.signature.keyId, 'owner-test-key-1');
  const ok = await inspectAllowlistDocument({ docText: JSON.stringify(a.document), config: cfg, nowMs: NOW });
  assert.equal(ok.status, 'VALID', ok.reasons.join());
  const r = await verifyRecipient({ config: cfg, chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, fetchDocument: async () => JSON.stringify(a.document) } });
  assert.equal(r.status, 'VERIFIED');
  const other = await verifyRecipient({ config: cfg, chainId: MOCK_CHAIN, recipient: OTHER, deps: { now: () => NOW, fetchDocument: async () => JSON.stringify(a.document) } });
  assert.equal(other.status, 'NOT_VERIFIED');
  const wrong = assembleAllowlistDocument(built.payload, hexToBytes(testKey(44).sign(new TextEncoder().encode(built.bytes))));
  assert.equal((await inspectAllowlistDocument({ docText: JSON.stringify(wrong.document), config: cfg, nowMs: NOW })).status, 'UNTRUSTED');
  const tampered = { ...a.document, payload: { ...a.document.payload, recipients: [GOOD, OTHER].sort() } };
  assert.equal((await inspectAllowlistDocument({ docText: JSON.stringify(tampered), config: cfg, nowMs: NOW })).status, 'UNTRUSTED');
  assert.equal(assembleAllowlistDocument(built.payload, new Uint8Array(63)).ok, false);
  assert.equal(assembleAllowlistDocument({ ...built.payload, recipients: [OTHER, GOOD] }, sig).ok, false, 'unsorted payload is refused');
});

test('owner CLI: allowlist-new and allowlist-assemble run offline, check the signature with a PUBLIC key and refuse private keys', () => {
  const run = (...args) => { try { return { code: 0, out: execFileSync(process.execPath, ['scripts/wallet-tools.js', ...args], { cwd: ROOT, stdio: 'pipe' }).toString() }; } catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; } };
  const dir = mkdtempSync(join(tmpdir(), 'tm-allowlist-'));
  try {
    const spec = join(dir, 'spec.json'); const payload = join(dir, 'payload.json'); const bin = join(dir, 'to-sign.bin');
    writeFileSync(spec, JSON.stringify({ chainId: MOCK_CHAIN, tokenContract: TOKEN, issuer: 'owner-test-key-1', sequence: 1, issuedAt: '2026-12-20T06:00:00Z', expiresAt: '2026-12-27T06:00:00Z', recipients: [OTHER, GOOD] }));
    let r = run('allowlist-new', spec, payload, bin);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /not identity, KYC or a trust check/);
    assert.equal(readFileSync(bin, 'utf8'), canonicalJson(JSON.parse(readFileSync(payload, 'utf8'))));
    // A throwaway key pair made only inside this test stands in for the owner's own tool.
    const { publicKey, privateKey: ownerSideKey } = generateKeyPairSync('ed25519');
    const pub = join(dir, 'public.pem'); writeFileSync(pub, publicKey.export({ type: 'spki', format: 'pem' }));
    const sigFile = join(dir, 'sig.bin'); writeFileSync(sigFile, sign(null, readFileSync(bin), ownerSideKey));
    const out = join(dir, 'allowlist.json');
    r = run('allowlist-assemble', payload, sigFile, out, '--pubkey', pub);
    assert.equal(r.code, 0, r.out); assert.match(r.out, /Signature checks out/);
    const doc = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(doc.format, 'tapemind-bem-recipient-allowlist/1'); assert.match(doc.signature.value, /^0x[0-9a-f]{128}$/);
    // Wrong public key: nothing written.
    const other = join(dir, 'other.pem'); writeFileSync(other, generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }));
    const out2 = join(dir, 'allowlist2.json');
    r = run('allowlist-assemble', payload, sigFile, out2, '--pubkey', other);
    assert.equal(r.code, 2); assert.match(r.out, /does not verify/);
    assert.throws(() => readFileSync(out2));
    // A private key file is refused.
    const priv = join(dir, 'private.pem'); writeFileSync(priv, ownerSideKey.export({ type: 'pkcs8', format: 'pem' }));
    r = run('allowlist-assemble', payload, sigFile, out2, '--pubkey', priv);
    assert.equal(r.code, 2); assert.match(r.out, /holds a private key/);
    // Mainnet chain and BEM contract are refused by allowlist-new.
    writeFileSync(spec, JSON.stringify({ chainId: 56, tokenContract: BSC_BEM, issuer: 'k', sequence: 1, issuedAt: '2026-12-20T06:00:00Z', expiresAt: '2026-12-27T06:00:00Z', recipients: [GOOD] }));
    r = run('allowlist-new', spec, join(dir, 'p2.json'), join(dir, 'b2.bin'));
    assert.equal(r.code, 2); assert.match(r.out, /refused mainnet/); assert.match(r.out, /known BEM contract/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
