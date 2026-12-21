// Offline functional checks for the user-confirmed test transfer. No browser or RPC calls.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEM_TRANSFER_CONFIG, PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, evaluateConfig } from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../../src/wallet/testnet-config.js';
import { createWalletConnection } from '../../src/wallet/connection.js';
import { RECOGNISED } from '../../src/wallet/providers.js';
import { RENEWAL_FORMAT } from '../../src/wallet/verification.js';
import { preflightTransfer, createUserConfirmation, submitConfirmedTransfer, PREPARED_TTL_MS } from '../../src/wallet/transfer.js';
import { mockProvider, walletEntry, forbidNetwork, registryConfig, withReview, NOW, GOOD } from './mocks.js';

let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

const second = readFileSync(new URL('../../allowlist/pending/bsc-testnet-allowlist-seq2.signed.json', import.meta.url), 'utf8');
const overlap = Date.parse('2026-12-26T12:00:00Z');
async function wallet(chainId = 97) {
  const provider = mockProvider({ chainId });
  const connection = createWalletConnection(walletEntry(provider), { expectedChainId: 97 });
  await connection.connect();
  const deps = { now: () => overlap, fetchDocument: async () => second };
  return { provider, connection, config: BEM_TESTNET_CONFIG, amount: '0.00000001', recipient: JSON.parse(second).payload.recipients[0], deps };
}
async function preview(ctx) {
  const r = await preflightTransfer(ctx);
  assert.equal(r.ok, true, JSON.stringify(r.reasons));
  const confirmation = createUserConfirmation(r.prepared, { type: 'click', isTrusted: true });
  return { prepared: r.prepared, confirmation };
}
function noRequest(p) {
  assert.equal(p.methods().includes('eth_sendTransaction'), false);
}

test('kill switch stays false and all refused network IDs stop at connection and review', async () => {
  assert.equal(PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, false);
  assert.equal(evaluateConfig(BEM_TRANSFER_CONFIG).status, 'PRODUCTION_DISABLED_IN_CODE');
  for (const chain of [1, 56, 196]) {
    const wrong = await wallet(chain);
    assert.equal((await preflightTransfer(wrong)).code, 'MAINNET_CHAIN_REFUSED');
    assert.equal(wrong.provider.methods().includes('eth_estimateGas'), false);
    noRequest(wrong.provider);
    const ctx = await wallet();
    const review = await preview(ctx);
    ctx.provider.emit('chainChanged', '0x' + chain.toString(16));
    assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).code, 'MAINNET_CHAIN_REFUSED');
    noRequest(ctx.provider);
  }
});

test('fresh provider chain read is required before fee estimation and at the final wallet boundary', async () => {
  for (const chain of [1, 56, 196, 98]) {
    const first = await wallet();
    first.provider.st.chainId = chain;
    assert.equal((await preflightTransfer(first)).ok, false);
    assert.equal(first.provider.methods().includes('eth_estimateGas'), false);
    noRequest(first.provider);
    const ctx = await wallet();
    const review = await preview(ctx);
    ctx.deps.fetchDocument = async () => { ctx.provider.st.chainId = chain; return second; };
    assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).status, 'NOT_SENT');
    noRequest(ctx.provider);
  }
});

test('an unavailable fresh network read refuses the confirmed preview', async () => {
  const ctx = await wallet();
  const review = await preview(ctx);
  ctx.provider.st.fail = { eth_chainId: new Error('provider unavailable') };
  assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).status, 'NOT_SENT');
  noRequest(ctx.provider);
});

test('confirmation remains bound to the very same connection', async () => {
  const ctx = await wallet();
  const other = await wallet();
  const review = await preview(ctx);
  assert.equal((await submitConfirmedTransfer({ ...other, ...review })).status, 'NOT_SENT');
  noRequest(ctx.provider);
  noRequest(other.provider);
});

test('the confirmation lifetime includes time spent rechecking evidence', async () => {
  const ctx = await wallet();
  const review = await preview(ctx);
  let clock = overlap;
  ctx.deps.now = () => clock;
  ctx.deps.fetchDocument = async () => {
    clock = overlap + PREPARED_TTL_MS;
    return second;
  };
  const r = await submitConfirmedTransfer({ ...ctx, ...review });
  assert.equal(r.status, 'NOT_SENT');
  noRequest(ctx.provider);
});

test('fee input must use positive hex quantities in range for the displayed and requested fields', async () => {
  for (const value of ['100', '0x0001', '0x' + 'f'.repeat(65), true]) {
    const ctx = await wallet();
    const read = ctx.provider.request;
    ctx.provider.request = (args) => args.method === 'eth_gasPrice' ? value : read(args);
    assert.equal((await preflightTransfer(ctx)).code, 'FEE_ESTIMATE_UNAVAILABLE');
    noRequest(ctx.provider);
  }
});

test('an owner review must still match when final reads complete', async () => {
  const ctx = { ...await wallet(), config: registryConfig(), recipient: GOOD, deps: { now: () => NOW } };
  const review = await preview(ctx);
  const read = ctx.provider.request;
  ctx.provider.request = (args) => {
    if (args.method === 'eth_call') ctx.config.transfers.enabled = false;
    return read(args);
  };
  assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).status, 'NOT_SENT');
  noRequest(ctx.provider);
});

test('the displayed MetaMask hint records the primary source and stays out of authorization', () => {
  const mm = RECOGNISED.find((p) => p.key === 'metamask');
  assert.equal(mm.rdns, 'io.metamask');
  assert.match(mm.source, /github\.com\/MetaMask\/metamask-extension\/blob\/[0-9a-f]{40}\//);
  for (const file of ['verification.js', 'transfer.js', 'config.js']) {
    assert.doesNotMatch(readFileSync(new URL('../../src/wallet/' + file, import.meta.url), 'utf8'), /\brdns\b|\.recognised\b/);
  }
  for (const file of ['wallet/ui.js', 'web/wallet-i18n.js']) {
    const code = readFileSync(new URL('../../src/' + file, import.meta.url), 'utf8');
    assert.match(code, /textContent/);
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write\(/);
  }
});

const first = readFileSync(new URL('./fixtures/seq1.signed.json', import.meta.url), 'utf8');
test('a changed signed sequence during review requires another preview, in either direction', async () => {
  for (const [beforeDoc, afterDoc] of [[first, second], [second, first]]) {
    const ctx = await wallet();
    ctx.deps.fetchDocument = async () => beforeDoc;
    const review = await preview(ctx);
    ctx.deps.fetchDocument = async () => afterDoc;
    assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).status, 'NOT_SENT');
    noRequest(ctx.provider);
  }
});

test('a rollover or expiry during the final chain read invalidates the signed preview', async () => {
  for (const renewal of [true, false]) {
    const ctx = await wallet();
    const boundary = Date.parse(renewal ? '2026-12-26T08:55:00Z' : '2027-01-02T08:00:00Z');
    let time = boundary - 1;
    ctx.deps.now = () => time;
    if (renewal) {
      ctx.config = withReview({ ...ctx.config, verification: { ...ctx.config.verification, renewal: 'overlap-v1' } });
      ctx.deps.fetchDocument = async () => ({ format: RENEWAL_FORMAT, documents: [JSON.parse(first), JSON.parse(second)] });
    }
    const review = await preview(ctx);
    const read = ctx.provider.request;
    ctx.provider.request = (args) => {
      if (args.method === 'eth_chainId') time = boundary;
      return read(args);
    };
    assert.equal((await submitConfirmedTransfer({ ...ctx, ...review })).status, 'NOT_SENT');
    noRequest(ctx.provider);
  }
});

test('network, review and registry freshness must also hold after reading fees', async () => {
  for (const change of ['chain', 'review', 'age', 'range']) {
    let now = NOW;
    const ctx = { ...await wallet(), config: registryConfig(), recipient: GOOD, deps: { now: () => now } };
    const read = ctx.provider.request;
    ctx.provider.request = (args) => {
      if (args.method === 'eth_gasPrice') {
        if (change === 'chain') ctx.provider.st.chainId = 56;
        if (change === 'review') ctx.config.transfers.enabled = false;
        if (change === 'age') now += 121000;
        if (change === 'range') return '0x' + 'f'.repeat(64);
      }
      return read(args);
    };
    const r = await preflightTransfer(ctx);
    assert.equal(r.ok, false);
    assert.equal(r.prepared, undefined);
    noRequest(ctx.provider);
  }
});

test('unchanged signed testnet evidence reaches only the mock, immediately following a chain check', async () => {
  const ctx = await wallet();
  const review = await preview(ctx);
  assert.equal(review.prepared.chainId, 97);
  assert.equal(review.prepared.amountUnits, '1');
  const result = await submitConfirmedTransfer({ ...ctx, ...review });
  assert.equal(result.status, 'SUBMITTED_BY_WALLET');
  assert.deepEqual(ctx.provider.methods().slice(-2), ['eth_chainId', 'eth_sendTransaction']);
  assert.equal(ctx.provider.methods().filter((name) => name === 'eth_sendTransaction').length, 1);
});
