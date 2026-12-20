import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { selectorOf } from '../../src/core/keccak.js';
import { BEM_TRANSFER_CONFIG } from '../../src/wallet/config.js';
import { createWalletConnection } from '../../src/wallet/connection.js';
import {
  preflightTransfer, createUserConfirmation, submitConfirmedTransfer, parseTokenAmount, formatUnits,
  encodeErc20Transfer, ERC20_TRANSFER_SELECTOR, PREPARED_TTL_MS, GAS_LIMIT_HEADROOM_PERCENT,
} from '../../src/wallet/transfer.js';
import { mockProvider, walletEntry, registryConfig, allowlistConfig, testKey, signedDoc, forbidNetwork, NOW, MOCK_CHAIN, ACCOUNT, ACCOUNT_2, GOOD, OTHER, TOKEN, TX_HASH } from './mocks.js';

let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

const SIGN_OR_SEND = /sign|send|wallet_|approve/i;
const click = () => ({ type: 'click', isTrusted: true });
const deps = { now: () => NOW };

async function setup(opts = {}, cfg = registryConfig()) {
  const p = mockProvider(opts);
  const connection = createWalletConnection(walletEntry(p), { expectedChainId: cfg.token.chainId });
  await connection.connect();
  return { p, connection, config: cfg };
}
const sends = (p) => p.calls.filter((c) => c.method === 'eth_sendTransaction').length;

test('amounts are exact: no rounding, no sign, no exponent, no zero', () => {
  assert.equal(parseTokenAmount('1.5', 18).units, 1_500_000_000_000_000_000n);
  assert.equal(parseTokenAmount('0.000000000000000001', 18).units, 1n);
  assert.equal(parseTokenAmount('12', 0).units, 12n);
  for (const bad of ['', '0', '0.0', '-1', '+1', '1e3', '1,000', ' 1', '01', '1.', '.5', '0.0000000000000000001', 'NaN', '1' + '0'.repeat(80)]) assert.equal(parseTokenAmount(bad, 18).ok, false, bad);
  assert.equal(parseTokenAmount('1', null).ok, false);
  assert.equal(formatUnits(1_500_000_000_000_000_000n, 18), '1.5');
  assert.equal(formatUnits(1n, 18), '0.000000000000000001');
  assert.equal(formatUnits(12n, 0), '12');
});

test('ERC-20 transfer encoding uses the standard selector and the exact recipient and amount', () => {
  assert.equal(selectorOf('transfer(address,uint256)'), ERC20_TRANSFER_SELECTOR);
  assert.equal(encodeErc20Transfer(GOOD, 255n), '0xa9059cbb' + '0'.repeat(24) + GOOD.slice(2) + '0'.repeat(62) + 'ff');
});

test('shipped config: every preflight is blocked as TRANSFERS_DISABLED and lists the owner values needed', async () => {
  const p = mockProvider();
  const connection = createWalletConnection(walletEntry(p));
  await connection.connect();
  const before = p.calls.length;
  const r = await preflightTransfer({ config: BEM_TRANSFER_CONFIG, connection, recipient: GOOD, amount: '1', deps });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'TRANSFERS_DISABLED');
  assert.ok(r.reasons.some((x) => /token.contract/.test(x)));
  assert.equal(p.calls.length, before, 'nothing was read, estimated or sent');
});

test('verified recipient: preflight checks the recipient again right now and prepares a frozen transfer for review', async () => {
  const { p, connection, config } = await setup();
  const r = await preflightTransfer({ config, connection, recipient: GOOD, amount: '2.5', deps });
  assert.equal(r.ok, true);
  const t = r.prepared;
  assert.equal(t.chainId, MOCK_CHAIN);
  assert.equal(t.tokenContract, TOKEN);
  assert.equal(t.from, ACCOUNT);
  assert.equal(t.recipient, GOOD);
  assert.equal(t.amount, '2.5');
  assert.equal(t.amountUnits, '2500000000000000000');
  assert.equal(t.estimatedFee, String(52000n * 1_000_000_000n));
  assert.equal(t.gasLimit, '57200'); assert.equal(t.gasPrice, '1000000000'); assert.equal(t.maxFee, String(57200n * 1_000_000_000n));
  assert.equal(t.verification.status, 'VERIFIED');
  assert.equal(t.verification.checkedAt, new Date(NOW).toISOString());
  assert.equal(Date.parse(t.expiresAt) - Date.parse(t.preparedAt), PREPARED_TTL_MS);
  assert.ok(Object.isFrozen(t) && Object.isFrozen(t.verification));
  assert.equal(sends(p), 0, 'preparing sends nothing');
  assert.ok(!p.methods().some((m) => SIGN_OR_SEND.test(m)), p.methods().join());
  const callsBefore = p.calls.filter((c) => c.method === 'eth_call').length;
  await preflightTransfer({ config, connection, recipient: GOOD, amount: '2.5', deps });
  assert.equal(p.calls.filter((c) => c.method === 'eth_call').length, callsBefore + 1, 'each preflight re-reads the source (no cache)');
});

test('unverified or uncertain recipients cannot prepare a transfer', async () => {
  const cases = [
    [{}, OTHER, 'NOT_VERIFIED'],
    [{ code: '0x6001' }, GOOD, 'UNTRUSTED'],
    [{ blockTime: Math.floor(NOW / 1000) - 10_000 }, GOOD, 'STALE'],
    [{ word: '0x' + '0'.repeat(63) + '7' }, GOOD, 'UNCERTAIN'],
    [{ fail: { eth_call: new Error('down') } }, GOOD, 'UNAVAILABLE'],
  ];
  for (const [opts, recipient, status] of cases) {
    const { p, connection, config } = await setup(opts);
    const r = await preflightTransfer({ config, connection, recipient, amount: '1', deps });
    assert.equal(r.ok, false, status);
    assert.equal(r.code, 'RECIPIENT_NOT_VERIFIED');
    assert.equal(r.verification.status, status);
    assert.equal(r.prepared, undefined);
    assert.equal(p.calls.filter((c) => c.method === 'eth_estimateGas').length, 0, 'no fee estimate for an unverified recipient');
    assert.equal(sends(p), 0);
  }
  // contradictory: two readers disagree
  const urls = ['https://rpc-x.invalid'];
  const cfg = registryConfig({ verification: { rpcUrls: urls, minAgreeingReaders: 2 } });
  const { p, connection } = await setup({}, cfg);
  const other = mockProvider({ listed: new Set() });
  const r = await preflightTransfer({ config: cfg, connection, recipient: GOOD, amount: '1', deps: { ...deps, makeRpcReader: () => (m, params) => other.request({ method: m, params }) } });
  assert.equal(r.code, 'RECIPIENT_NOT_VERIFIED');
  assert.equal(r.verification.status, 'CONTRADICTORY');
  assert.equal(sends(p), 0);
});

test('preflight blocks malformed input, wrong network and no wallet before any check', async () => {
  const { p, connection, config } = await setup();
  const n = p.calls.length;
  assert.equal((await preflightTransfer({ config, connection, recipient: '0x12', amount: '1', deps })).code, 'MALFORMED_RECIPIENT');
  assert.equal((await preflightTransfer({ config, connection, recipient: GOOD, amount: '1.2.3', deps })).code, 'BAD_AMOUNT');
  assert.equal((await preflightTransfer({ config, connection, recipient: TOKEN, amount: '1', deps })).code, 'RECIPIENT_IS_TOKEN_CONTRACT');
  assert.equal(p.calls.length, n);
  const wrong = await setup({ chainId: 7777 }); // a made-up non-mainnet chain ID
  const w = await preflightTransfer({ config, connection: wrong.connection, recipient: GOOD, amount: '1', deps });
  assert.equal(w.code, 'WRONG_NETWORK');
  assert.match(w.reasons[0], /TapeMind does not switch it/);
  assert.ok(!wrong.p.methods().some((m) => /switch|add/i.test(m)));
  const idle = createWalletConnection(walletEntry(mockProvider()));
  assert.equal((await preflightTransfer({ config, connection: idle, recipient: GOOD, amount: '1', deps })).code, 'NOT_CONNECTED');
  assert.equal((await preflightTransfer({ config, connection: null, recipient: GOOD, amount: '1', deps })).code, 'NOT_CONNECTED');
});

test('an account change during the check makes the preflight start over', async () => {
  const { p, connection, config } = await setup();
  const orig = p.request;
  p.request = async (a) => { if (a.method === 'eth_call') p.emit('accountsChanged', [ACCOUNT_2]); return orig(a); };
  const r = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  assert.equal(r.code, 'STATE_CHANGED');
});

test('no signing or send method is called before an explicit user confirmation', async () => {
  const { p, connection, config } = await setup();
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  // no confirmation at all
  assert.equal((await submitConfirmedTransfer({ prepared, confirmation: null, config, connection, deps })).code, 'NOT_CONFIRMED');
  // a forged confirmation object
  assert.equal((await submitConfirmedTransfer({ prepared, confirmation: { digest: prepared.digest }, config, connection, deps })).code, 'NOT_CONFIRMED');
  assert.equal(sends(p), 0);
  assert.ok(!p.methods().some((m) => SIGN_OR_SEND.test(m)));
});

test('agents and background jobs cannot confirm: synthetic events, missing user activation and copied transfers are refused', async () => {
  const { p, connection, config } = await setup();
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  // A script-dispatched event is never trusted (isTrusted is false for events made by code).
  const synthetic = new Event('click');
  assert.equal(synthetic.isTrusted, false);
  assert.throws(() => createUserConfirmation(prepared, synthetic), (e) => e.code === 'NO_TRUSTED_USER_CLICK');
  assert.throws(() => createUserConfirmation(prepared, undefined), (e) => e.code === 'NO_TRUSTED_USER_CLICK'); // timer / background job
  assert.throws(() => createUserConfirmation(prepared, { type: 'click', isTrusted: false, actor: 'agent' }), (e) => e.code === 'NO_TRUSTED_USER_CLICK');
  assert.throws(() => createUserConfirmation(prepared, { type: 'keydown', isTrusted: true }), (e) => e.code === 'NO_TRUSTED_USER_CLICK');
  assert.throws(() => createUserConfirmation(prepared, click(), { userActivation: { isActive: false } }), (e) => e.code === 'NO_USER_ACTIVATION');
  const copy = JSON.parse(JSON.stringify(prepared));
  assert.throws(() => createUserConfirmation(copy, click()), (e) => e.code === 'NOT_PREPARED');
  assert.equal((await submitConfirmedTransfer({ prepared: copy, confirmation: null, config, connection, deps })).code, 'NOT_PREPARED');
  // an agent-made "prepared" object for an unverified recipient
  const forged = Object.freeze({ ...prepared, recipient: OTHER });
  assert.throws(() => createUserConfirmation(forged, click()), (e) => e.code === 'NOT_PREPARED');
  assert.equal(sends(p), 0);
});

test('a confirmed transfer makes exactly one wallet send request with the exact prepared values, once', async () => {
  const { p, connection, config } = await setup();
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '3', deps });
  const confirmation = createUserConfirmation(prepared, click(), { userActivation: { isActive: true } });
  const r = await submitConfirmedTransfer({ prepared, confirmation, config, connection, deps });
  assert.equal(r.status, 'SUBMITTED_BY_WALLET');
  assert.equal(r.transactionHash, TX_HASH);
  const sent = p.calls.filter((c) => c.method === 'eth_sendTransaction');
  assert.equal(sent.length, 1);
  // The gas limit and price shown on the confirmation screen are the ones sent to the wallet.
  assert.deepEqual(sent[0].params, [{ from: ACCOUNT, to: TOKEN, data: encodeErc20Transfer(GOOD, 3n * 10n ** 18n), value: '0x0', gas: '0x' + BigInt(prepared.gasLimit).toString(16), gasPrice: '0x' + BigInt(prepared.gasPrice).toString(16) }]);
  assert.deepEqual(sent[0].params[0].gas, '0xdf70'); assert.deepEqual(sent[0].params[0].gasPrice, '0x3b9aca00');
  assert.ok(!p.methods().some((m) => /sign|wallet_|eth_sendRawTransaction/i.test(m)), 'TapeMind never asks for a signature itself');
  // single use
  assert.equal((await submitConfirmedTransfer({ prepared, confirmation, config, connection, deps })).code, 'ALREADY_USED');
  assert.throws(() => createUserConfirmation(prepared, click()), (e) => e.code === 'ALREADY_USED');
  assert.equal(sends(p), 1);
});

test('the recipient is verified again just before the send; a change blocks it', async () => {
  const { p, connection, config } = await setup();
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  const confirmation = createUserConfirmation(prepared, click());
  p.st.listed = new Set(); // removed from the registry after the review screen opened
  const r = await submitConfirmedTransfer({ prepared, confirmation, config, connection, deps });
  assert.equal(r.status, 'NOT_SENT');
  assert.equal(r.code, 'RECIPIENT_NOT_VERIFIED');
  assert.equal(sends(p), 0);
});

test('stale prepared transfers are refused: account or network change, disconnect, expiry, config change', async () => {
  const scenarios = [
    ['STATE_CHANGED', async ({ p }) => p.emit('accountsChanged', [ACCOUNT_2])],
    ['TEST_CHAIN_NOT_ACCEPTED', async ({ p }) => p.emit('chainChanged', '0x1e61')],
    ['MAINNET_CHAIN_REFUSED', async ({ p }) => p.emit('chainChanged', '0x1')],
    ['STATE_CHANGED', async ({ connection }) => connection.disconnect()],
  ];
  for (const [code, change] of scenarios) {
    const s = await setup();
    const { prepared } = await preflightTransfer({ config: s.config, connection: s.connection, recipient: GOOD, amount: '1', deps });
    const confirmation = createUserConfirmation(prepared, click());
    await change(s);
    const r = await submitConfirmedTransfer({ prepared, confirmation, config: s.config, connection: s.connection, deps });
    assert.equal(r.code, code);
    assert.equal(sends(s.p), 0);
  }
  const s = await setup();
  const a = await preflightTransfer({ config: s.config, connection: s.connection, recipient: GOOD, amount: '1', deps });
  const late = await submitConfirmedTransfer({ prepared: a.prepared, confirmation: createUserConfirmation(a.prepared, click()), config: s.config, connection: s.connection, deps: { now: () => NOW + PREPARED_TTL_MS } });
  assert.equal(late.code, 'EXPIRED');
  const b = await preflightTransfer({ config: s.config, connection: s.connection, recipient: GOOD, amount: '1', deps });
  const off = { ...s.config, transfers: { enabled: false } };
  assert.equal((await submitConfirmedTransfer({ prepared: b.prepared, confirmation: createUserConfirmation(b.prepared, click()), config: off, connection: s.connection, deps })).code, 'CONFIG_CHANGED');
  assert.equal(sends(s.p), 0);
});

test('wallet rejection or error: reported once, never retried', async () => {
  for (const [err, status] of [[Object.assign(new Error('User denied'), { code: 4001 }), 'REJECTED_IN_WALLET'], [Object.assign(new Error('internal'), { code: -32603 }), 'OUTCOME_UNKNOWN']]) {
    const { p, connection, config } = await setup({ fail: {} });
    const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
    p.st.fail = { eth_sendTransaction: err };
    const r = await submitConfirmedTransfer({ prepared, confirmation: createUserConfirmation(prepared, click()), config, connection, deps });
    assert.equal(r.status, status);
    assert.equal(sends(p), 1, 'one attempt only');
  }
  const { p, connection, config } = await setup({ sendResult: 'ok' });
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
  const r = await submitConfirmedTransfer({ prepared, confirmation: createUserConfirmation(prepared, click()), config, connection, deps });
  assert.equal(r.status, 'OUTCOME_UNKNOWN');
  assert.equal(sends(p), 1);
});

test('signed-allowlist source works through the same preflight and blocks unlisted recipients', async () => {
  const key = testKey();
  const cfg = allowlistConfig(key);
  const { p, connection } = await setup({}, cfg);
  const d = { ...deps, fetchDocument: async () => signedDoc(key) };
  assert.equal((await preflightTransfer({ config: cfg, connection, recipient: GOOD, amount: '1', deps: d })).ok, true);
  const no = await preflightTransfer({ config: cfg, connection, recipient: OTHER, amount: '1', deps: d });
  assert.equal(no.code, 'RECIPIENT_NOT_VERIFIED');
  assert.equal(sends(p), 0);
});

// QA 2026-12-20 (BSC Testnet, tx 0x0beca881...cdf3f): eth_estimateGas 51725, eth_gasPrice 0.1 gwei; the app showed
// 0.0000051725 tBNB, but the transaction carried no fee fields and MetaMask chose 1 gwei (0.000051332 tBNB paid).
test('fee regression: the price and gas limit on the confirmation screen are exactly the ones sent to the wallet', async () => {
  assert.equal(GAS_LIMIT_HEADROOM_PERCENT, 10n);
  const { p, connection, config } = await setup({ gas: 51725n, gasPrice: 100_000_000n });
  const { prepared } = await preflightTransfer({ config, connection, recipient: GOOD, amount: '0.000000000000000001', deps });
  assert.equal(prepared.estimatedGas, '51725');
  assert.equal(prepared.gasLimit, '56898'); // ceil(51725 * 1.10)
  assert.equal(prepared.gasPrice, '100000000');
  assert.equal(prepared.estimatedFee, '5172500000000'); // what the app showed in QA
  assert.equal(prepared.maxFee, String(56898n * 100_000_000n));
  const confirmation = createUserConfirmation(prepared, click(), { userActivation: { isActive: true } });
  await submitConfirmedTransfer({ prepared, confirmation, config, connection, deps });
  const [tx] = p.calls.find((c) => c.method === 'eth_sendTransaction').params;
  assert.equal(BigInt(tx.gasPrice), BigInt(prepared.gasPrice), 'the wallet is offered the shown price, not left to pick its own');
  assert.equal(BigInt(tx.gas), BigInt(prepared.gasLimit));
  assert.ok(BigInt(tx.gas) * BigInt(tx.gasPrice) === BigInt(prepared.maxFee), 'the maximum fee shown is the most this transaction can cost at that price');
  assert.ok(!('maxFeePerGas' in tx) && !('maxPriorityFeePerGas' in tx));
});

test('fee guard: a zero or missing gas price prepares nothing', async () => {
  for (const gasPrice of [0n]) {
    const { p, connection, config } = await setup({ gasPrice });
    const r = await preflightTransfer({ config, connection, recipient: GOOD, amount: '1', deps });
    assert.equal(r.ok, false); assert.equal(r.code, 'FEE_ESTIMATE_UNAVAILABLE');
    assert.equal(sends(p), 0);
  }
});

