import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { verifyRecipient, STATUSES, MEANING } from '../../src/wallet/verification.js';
import { BEM_TRANSFER_CONFIG } from '../../src/wallet/config.js';
import { toChecksumAddress } from '../../src/wallet/address.js';
import { registryConfig, allowlistConfig, testKey, signedDoc, mockReader, forbidNetwork, NOW, MOCK_CHAIN, GOOD, OTHER, SELECTOR, REGISTRY } from './mocks.js';

let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

const reg = (cfgOver = {}, readerOpts = {}, extra = {}) => {
  const walletReader = mockReader(readerOpts);
  return { walletReader, run: (recipient = GOOD, chainId = MOCK_CHAIN) => verifyRecipient({ config: registryConfig(cfgOver), chainId, recipient, deps: { now: () => NOW, walletReader, ...extra } }) };
};

test('registry: listed address is VERIFIED, bound to the exact chain and address, with source and block', async () => {
  const { run, walletReader } = reg();
  const r = await run();
  assert.equal(r.status, 'VERIFIED');
  assert.equal(r.eligible, true);
  assert.equal(r.recipient, GOOD);
  assert.equal(r.chainId, MOCK_CHAIN);
  assert.equal(r.source.kind, 'onchain-registry');
  assert.equal(r.source.id, REGISTRY);
  assert.equal(r.checkedAt, new Date(NOW).toISOString());
  assert.equal(r.evidence.readers[0].block.number, 1000);
  assert.equal(r.meaning, MEANING);
  assert.match(MEANING, /not identity\/KYC/);
  const call = walletReader.provider.calls.find((c) => c.method === 'eth_call');
  assert.equal(call.params[0].data, SELECTOR + GOOD.slice(2).padStart(64, '0'), 'the exact address is checked');
  assert.equal(call.params[1], '0x3e8', 'the call is pinned to the block it reported');
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.source));
});

test('registry: unlisted, other and look-alike addresses are NOT_VERIFIED', async () => {
  const { run } = reg();
  assert.equal((await run(OTHER)).status, 'NOT_VERIFIED');
  const nearly = GOOD.slice(0, -1) + '4';
  assert.equal((await run(nearly)).status, 'NOT_VERIFIED');
  const mixed = '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed';
  const r = await reg({}, { listed: new Set([mixed]) }).run(toChecksumAddress(mixed));
  assert.equal(r.status, 'VERIFIED', 'checksum case of the same address is the same address');
  assert.equal(r.recipient, mixed);
});

test('malformed recipients never reach the source', async () => {
  const { run, walletReader } = reg();
  for (const bad of ['', '0x12', ' ' + GOOD, '0x0000000000000000000000000000000000000000', 'Alice (verified)', GOOD.replace('0x3', '0xG')]) {
    const r = await run(bad);
    assert.equal(r.status, 'MALFORMED_ADDRESS', bad);
    assert.equal(r.eligible, false);
  }
  assert.equal(walletReader.provider.calls.length, 0);
});

test('shipped config: NOT_CONFIGURED, fails closed, reads nothing', async () => {
  const walletReader = mockReader();
  const r = await verifyRecipient({ config: BEM_TRANSFER_CONFIG, chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, walletReader } });
  assert.equal(r.status, 'NOT_CONFIGURED');
  assert.equal(r.eligible, false);
  assert.equal(walletReader.provider.calls.length, 0);
});

test('wrong connected chain: CHAIN_MISMATCH before any read', async () => {
  const { run, walletReader } = reg();
  const r = await run(GOOD, 56);
  assert.equal(r.status, 'CHAIN_MISMATCH');
  assert.equal(walletReader.provider.calls.length, 0);
});

test('registry: every uncertain answer fails closed with its own status', async () => {
  const cases = [
    [{}, { chainId: 56 }, 'UNTRUSTED'],                                // reader on another chain
    [{}, { code: '0x' }, 'UNTRUSTED'],                                 // no contract at registry
    [{}, { code: '0x6001' }, 'UNTRUSTED'],                             // different code than pinned
    [{}, { blockTime: Math.floor(NOW / 1000) - 500 }, 'STALE'],        // old block
    [{}, { blockTime: Math.floor(NOW / 1000) + 3600 }, 'UNCERTAIN'],   // block from the future
    [{}, { word: '0x' + '0'.repeat(63) + '2' }, 'UNCERTAIN'],          // not a bool
    [{}, { word: '0x01' }, 'UNCERTAIN'],                               // not a 32-byte word
    [{}, { blockHash: 'nope' }, 'UNCERTAIN'],                          // malformed block
    [{}, { fail: { eth_call: new Error('down') } }, 'UNAVAILABLE'],
    [{}, { fail: { eth_chainId: new Error('down') } }, 'UNAVAILABLE'],
    [{}, { fail: { eth_call: Object.assign(new Error('execution reverted'), { kind: 'revert' }) } }, 'UNCERTAIN'],
  ];
  for (const [cfg, opts, status] of cases) {
    const r = await reg(cfg, opts).run();
    assert.equal(r.status, status, JSON.stringify(opts));
    assert.equal(r.eligible, false);
    assert.ok(r.reasons.length > 0);
  }
  for (const s of ['UNTRUSTED', 'STALE', 'UNCERTAIN', 'UNAVAILABLE', 'CONTRADICTORY']) assert.ok(STATUSES.includes(s));
});

test('registry: an unavailable reader is tried once, never retried or replaced', async () => {
  const { run, walletReader } = reg({}, { fail: { eth_call: new Error('timeout') } });
  const r = await run();
  assert.equal(r.status, 'UNAVAILABLE');
  assert.equal(walletReader.provider.calls.filter((c) => c.method === 'eth_call').length, 1);
});

test('registry: several readers must all answer and agree; disagreement is CONTRADICTORY', async () => {
  const urls = ['https://rpc-a.invalid', 'https://rpc-b.invalid'];
  const cfg = { verification: { rpcUrls: urls, useWalletReader: true, minAgreeingReaders: 3 } };
  const run = (readers) => verifyRecipient({ config: registryConfig(cfg), chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, walletReader: readers.wallet, makeRpcReader: (u) => readers[u] } });
  const agree = { wallet: mockReader(), [urls[0]]: mockReader({ blockNumber: 999, blockHash: '0x' + 'ee'.repeat(32) }), [urls[1]]: mockReader() };
  assert.equal((await run(agree)).status, 'VERIFIED');
  assert.equal((await run(agree)).evidence.readers.length, 3);
  const disagree = { wallet: mockReader(), [urls[0]]: mockReader({ listed: new Set() }), [urls[1]]: mockReader() };
  assert.equal((await run(disagree)).status, 'CONTRADICTORY');
  const fork = { wallet: mockReader(), [urls[0]]: mockReader({ blockHash: '0x' + 'ff'.repeat(32) }), [urls[1]]: mockReader() };
  assert.equal((await run(fork)).status, 'CONTRADICTORY');
  const oneDown = { wallet: mockReader(), [urls[0]]: mockReader({ fail: { eth_getBlockByNumber: new Error('502') } }), [urls[1]]: mockReader() };
  assert.equal((await run(oneDown)).status, 'UNAVAILABLE');
  const noWallet = await verifyRecipient({ config: registryConfig(cfg), chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, makeRpcReader: (u) => agree[u] } });
  assert.equal(noWallet.status, 'UNAVAILABLE');
});

test('verification is deterministic and never cached: same inputs, same result; changed source, changed result', async () => {
  const { run, walletReader } = reg();
  const a = await run(); const b = await run();
  assert.deepEqual(a, b);
  assert.equal(a.bindingDigest, b.bindingDigest);
  walletReader.provider.st.listed = new Set();
  const c = await run();
  assert.equal(c.status, 'NOT_VERIFIED', 'the second check read the source again');
  assert.equal(walletReader.provider.calls.filter((x) => x.method === 'eth_call').length, 3);
});

test('no bypass: cached results, flags or labels passed in are ignored', async () => {
  const walletReader = mockReader();
  const fake = { status: 'VERIFIED', eligible: true, recipient: OTHER, chainId: MOCK_CHAIN };
  const r = await verifyRecipient({ config: registryConfig(), chainId: MOCK_CHAIN, recipient: OTHER, verified: true, force: true, cached: fake, label: 'Verified exchange', deps: { now: () => NOW, walletReader, cachedResult: fake, override: true, trust: 'agent' } });
  assert.equal(r.status, 'NOT_VERIFIED');
});

// ---------- signed allowlist ----------

const key = testKey();
const al = (docs, over = {}, extra = {}) => verifyRecipient({ config: allowlistConfig(key, over), chainId: MOCK_CHAIN, recipient: extra.recipient ?? GOOD, deps: { now: () => NOW, fetchDocument: async (u) => { const d = docs[u] ?? docs.default; if (d instanceof Error) throw d; return d; }, ...extra.deps } });

test('signed allowlist: owner-signed document for this chain and token verifies a listed address', async () => {
  const r = await al({ default: signedDoc(key) });
  assert.equal(r.status, 'VERIFIED');
  assert.equal(r.evidence.sequence, 5);
  assert.equal(r.source.kind, 'signed-allowlist');
  assert.equal((await al({ default: signedDoc(key) }, {}, { recipient: OTHER })).status, 'NOT_VERIFIED');
});

test('signed allowlist: tampered, foreign, expired, old, future, unsorted or contradictory documents fail closed', async () => {
  const other = testKey();
  const cases = [
    [signedDoc(key, {}, { tamper: { recipients: [GOOD, OTHER] } }), 'UNTRUSTED'],
    [signedDoc(other), 'UNTRUSTED'],
    [signedDoc(key, { chainId: 56 }), 'UNTRUSTED'],
    [signedDoc(key, { tokenContract: '0x5555555555555555555555555555555555555555' }), 'UNTRUSTED'],
    [signedDoc(key, { issuer: 'someone-else' }), 'UNTRUSTED'],
    [signedDoc(key, { expiresAt: '2026-12-19T11:00:00Z' }), 'STALE'],
    [signedDoc(key, { issuedAt: '2026-12-10T00:00:00Z' }), 'STALE'],
    [signedDoc(key, { sequence: 2 }), 'STALE'],
    [signedDoc(key, { issuedAt: '2026-12-20T00:00:00Z' }), 'UNCERTAIN'],
    [signedDoc(key, { recipients: [OTHER, GOOD] }), 'UNTRUSTED'],
    [signedDoc(key, { recipients: [GOOD, GOOD] }), 'UNTRUSTED'],
    [signedDoc(key, { recipients: [GOOD, toChecksumAddress('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed')] }), 'UNTRUSTED'],
    ['not json', 'UNTRUSTED'],
    [JSON.stringify({ format: 'something-else' }), 'UNTRUSTED'],
    [new Error('404'), 'UNAVAILABLE'],
  ];
  for (const [doc, status] of cases) {
    const r = await al({ default: doc });
    assert.equal(r.status, status, typeof doc === 'string' ? doc.slice(0, 80) : String(doc));
    assert.equal(r.eligible, false);
  }
  const two = { verification: { documentUrls: ['https://a.invalid/l.json', 'https://b.invalid/l.json'] } };
  assert.equal((await al({ 'https://a.invalid/l.json': signedDoc(key), 'https://b.invalid/l.json': signedDoc(key) }, two)).status, 'VERIFIED');
  assert.equal((await al({ 'https://a.invalid/l.json': signedDoc(key), 'https://b.invalid/l.json': signedDoc(key, { sequence: 6 }) }, two)).status, 'CONTRADICTORY');
  assert.equal((await al({ 'https://a.invalid/l.json': signedDoc(key), 'https://b.invalid/l.json': new Error('down') }, two)).status, 'UNAVAILABLE');
});

test('signed allowlist: no Ed25519 support means UNAVAILABLE, not verified', async () => {
  const subtle = { importKey: async () => { throw new Error('NotSupportedError'); } };
  const r = await al({ default: signedDoc(key) }, {}, { deps: { subtle } });
  assert.equal(r.status, 'UNAVAILABLE');
});
