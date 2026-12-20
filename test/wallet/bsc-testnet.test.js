// BSC Testnet (chain 97) only: network selection, wrong-chain rejection, token configuration,
// transfer safeguards and production isolation. Offline: mock wallets and readers only; fetch throws.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BEM_TRANSFER_CONFIG, evaluateConfig, ACCEPTED_TEST_NETWORKS, isAcceptedTestChain, isRefusedMainnet,
  PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, TEST_TOKEN_KIND,
} from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../../src/wallet/testnet-config.js';
import { createWalletConnection } from '../../src/wallet/connection.js';
import { verifyRecipient } from '../../src/wallet/verification.js';
import { preflightTransfer, createUserConfirmation, submitConfirmedTransfer } from '../../src/wallet/transfer.js';
import { buildAllowlistPayload } from '../../src/wallet/allowlist-build.js';
import { NETWORKS } from '../../src/core/networks.js';
import { mockProvider, walletEntry, registryConfig, withReview, forbidNetwork, NOW, GOOD, TOKEN } from './mocks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const deps = { now: () => NOW };
const click = () => ({ type: 'click', isTrusted: true });
const sends = (p) => p.calls.filter((c) => c.method === 'eth_sendTransaction').length;
// Chains that must never be accepted in testnet mode: mainnets and other test or dev chains.
const OTHER_TEST_CHAINS = [5, 98, 1337, 31337, 11155111, 195, 80002, 421614];
let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

const connect = async (chainId) => {
  const p = mockProvider({ chainId });
  const connection = createWalletConnection(walletEntry(p), { expectedChainId: 97 });
  await connection.connect();
  return { p, connection };
};

test('network selection: the only accepted test network is BSC Testnet (97, tBNB), from BNB Chain docs; it is not a mainnet', () => {
  assert.deepEqual(ACCEPTED_TEST_NETWORKS.map((n) => [n.chainId, n.name, n.nativeSymbol]), [[97, 'BSC Testnet', 'tBNB']]);
  assert.equal(ACCEPTED_TEST_NETWORKS[0].source, 'https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/');
  assert.equal(ACCEPTED_TEST_NETWORKS[0].explorer, 'https://testnet.bscscan.com/');
  assert.ok(Object.isFrozen(ACCEPTED_TEST_NETWORKS) && Object.isFrozen(ACCEPTED_TEST_NETWORKS[0]));
  assert.ok(isAcceptedTestChain(97) && !isRefusedMainnet(97));
  assert.equal(NETWORKS.bsc.chainId, 56);
  for (const id of [1, 56, 196, ...OTHER_TEST_CHAINS, 0, -97, 97.5, '97', '0x61', null, undefined]) assert.ok(!isAcceptedTestChain(id), String(id));
  // The shipped testnet config and its page point only at chain 97; the production page has no mode attribute.
  assert.equal(BEM_TESTNET_CONFIG.token.chainId, 97);
  assert.equal(BEM_TESTNET_CONFIG.verification.chainId, 97);
  assert.match(readFileSync(join(ROOT, 'src', 'web', 'wallet-testnet.html'), 'utf8'), /<body data-wallet-mode="testnet">/);
  assert.doesNotMatch(readFileSync(join(ROOT, 'src', 'web', 'wallet.html'), 'utf8'), /data-wallet-mode/);
  const ui = readFileSync(join(ROOT, 'src', 'wallet', 'ui.js'), 'utf8');
  assert.match(ui, /const expectedChainId = config\.token\.chainId \?\? null;/);
});

test('wrong-chain rejection in the config: any chain other than 97 is refused in testnet mode, even fully filled, enabled and reviewed', () => {
  assert.equal(evaluateConfig(registryConfig()).status, 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS');
  for (const id of OTHER_TEST_CHAINS) {
    const base = registryConfig();
    const cfg = withReview({ ...base, token: { ...base.token, chainId: id }, verification: { ...base.verification, chainId: id } });
    const e = evaluateConfig(cfg);
    assert.equal(e.status, 'TEST_CHAIN_NOT_ACCEPTED', String(id));
    assert.equal(e.transfersEnabled, false);
    assert.ok(e.problems.some((p) => /not an accepted test network; testnet mode accepts only 97 \(BSC Testnet\)/.test(p)));
  }
  for (const id of [1, 56, 196]) {
    const base = registryConfig();
    const e = evaluateConfig(withReview({ ...base, token: { ...base.token, chainId: id }, verification: { ...base.verification, chainId: id } }));
    assert.equal(e.status, 'MAINNET_CHAIN_REFUSED', String(id)); assert.equal(e.transfersEnabled, false);
  }
  // Token on 97 but verification source on another chain: refused too.
  const base = registryConfig();
  assert.equal(evaluateConfig(withReview({ ...base, verification: { ...base.verification, chainId: 98 } })).transfersEnabled, false);
});

test('wrong-chain rejection at the wallet: 56, 1, 196 and every other chain are refused before any fee estimate or wallet prompt', async () => {
  for (const id of [56, 1, 196, ...OTHER_TEST_CHAINS]) {
    const { p, connection } = await connect(id);
    const r = await preflightTransfer({ config: registryConfig(), connection, recipient: GOOD, amount: '1', deps });
    assert.equal(r.ok, false, String(id));
    assert.equal(r.code, isRefusedMainnet(id) ? 'MAINNET_CHAIN_REFUSED' : 'WRONG_NETWORK', String(id));
    assert.ok(!p.methods().includes('eth_estimateGas') && sends(p) === 0, String(id));
    const v = await verifyRecipient({ config: registryConfig(), chainId: id, recipient: GOOD, deps: { ...deps, walletReader: (m, q) => connection.read(m, q) } });
    assert.equal(v.status, 'CHAIN_MISMATCH', String(id)); assert.equal(v.eligible, false);
  }
  const ok = await connect(97);
  const r = await preflightTransfer({ config: registryConfig(), connection: ok.connection, recipient: GOOD, amount: '1', deps });
  assert.equal(r.ok, true);
  assert.equal(r.prepared.chainId, 97);
  assert.equal(sends(ok.p), 0, 'preparing sends nothing');
});

test('wrong-chain rejection after preparation: a switch to 56, to another test chain or back is refused and nothing is sent', async () => {
  for (const [hex, code] of [['0x38', 'MAINNET_CHAIN_REFUSED'], ['0xaa36a7', 'TEST_CHAIN_NOT_ACCEPTED'], ['0x62', 'TEST_CHAIN_NOT_ACCEPTED']]) {
    const { p, connection } = await connect(97);
    const { prepared } = await preflightTransfer({ config: registryConfig(), connection, recipient: GOOD, amount: '1', deps });
    const confirmation = createUserConfirmation(prepared, click());
    p.emit('chainChanged', hex);
    const r = await submitConfirmedTransfer({ prepared, confirmation, config: registryConfig(), connection, deps });
    assert.equal(r.code, code, hex);
    assert.equal(sends(p), 0, hex);
  }
});

test('token configuration: only the owner test token on 97, 8 decimals, never BEM; amounts follow 8 decimals exactly', async () => {
  const t = BEM_TESTNET_CONFIG.token;
  assert.deepEqual([t.kind, t.symbol, t.decimals, t.chainId], [TEST_TOKEN_KIND, 'TMTEST', 8, 97]);
  const { connection } = await connect(97);
  const cfg = withReview({ ...registryConfig(), token: { ...registryConfig().token, decimals: 8 } });
  const one = await preflightTransfer({ config: cfg, connection, recipient: GOOD, amount: '1.00000001', deps });
  assert.equal(one.ok, true); assert.equal(one.prepared.amountUnits, '100000001');
  const tooFine = await preflightTransfer({ config: cfg, connection, recipient: GOOD, amount: '0.000000001', deps });
  assert.equal(tooFine.code, 'BAD_AMOUNT');
  const toToken = await preflightTransfer({ config: cfg, connection, recipient: TOKEN, amount: '1', deps });
  assert.equal(toToken.code, 'RECIPIENT_IS_TOKEN_CONTRACT');
});

test('transfer safeguards: the shipped (enabled, owner-reviewed) testnet config prepares nothing for an unlisted or unreachable recipient; the wallet is never asked to sign', async () => {
  const { p, connection } = await connect(97);
  const r = await preflightTransfer({ config: BEM_TESTNET_CONFIG, connection, recipient: GOOD, amount: '1', deps });
  // Testnet transfers were enabled by the owner on 2026-12-20 after QA Phase 1; the allowlist is not reachable in tests, so nothing is eligible.
  assert.equal(r.ok, false); assert.equal(r.code, 'RECIPIENT_NOT_VERIFIED');
  // With no reachable document (network forbidden in tests) the shipped allowlist source fails closed.
  const v = await verifyRecipient({ config: BEM_TESTNET_CONFIG, chainId: 97, recipient: GOOD, deps: { ...deps, walletReader: (m, q) => connection.read(m, q) } });
  assert.notEqual(v.status, 'VERIFIED'); assert.equal(v.eligible, false);
  // Even with every value filled, transfers.enabled false or an unmatched review keeps it off.
  const filled = registryConfig();
  assert.equal(evaluateConfig(withReview({ ...filled, transfers: { enabled: false } })).status, 'DISABLED_BY_CONFIG');
  assert.equal(evaluateConfig({ ...filled, ownerReview: { ...filled.ownerReview, configDigest: '0x' + '0'.repeat(64) } }).status, 'NOT_REVIEWED');
  const forged = { prepared: Object.freeze({ chainId: 97 }), confirmation: Object.freeze({}) };
  assert.equal((await submitConfirmedTransfer({ ...forged, config: filled, connection, deps })).code, 'NOT_PREPARED');
  assert.deepEqual(p.methods().filter((m) => !['eth_requestAccounts', 'eth_chainId'].includes(m)), []);
  assert.equal(sends(p), 0);
});

test('production isolation: production stays disabled in code whatever its values, and shares nothing with the BSC Testnet config', () => {
  assert.equal(PRODUCTION_TRANSFERS_PERMITTED_IN_CODE, false);
  assert.equal(BEM_TRANSFER_CONFIG.mode, 'production');
  for (const v of [BEM_TRANSFER_CONFIG.token.chainId, BEM_TRANSFER_CONFIG.token.contract, BEM_TRANSFER_CONFIG.token.decimals, BEM_TRANSFER_CONFIG.verification, BEM_TRANSFER_CONFIG.ownerReview]) assert.equal(v, null);
  assert.equal(BEM_TRANSFER_CONFIG.transfers.enabled, false);
  // A production config with the testnet's values, enabled and reviewed, is still disabled in code.
  const asProd = withReview({ ...registryConfig(), mode: 'production' });
  const e = evaluateConfig(asProd);
  assert.equal(e.status, 'PRODUCTION_DISABLED_IN_CODE'); assert.equal(e.transfersEnabled, false);
  // A testnet config that reuses a production value is refused.
  const prod = { ...BEM_TRANSFER_CONFIG, token: { ...BEM_TRANSFER_CONFIG.token, chainId: 97 } };
  assert.equal(evaluateConfig(registryConfig(), { production: prod }).transfersEnabled, false);
  assert.equal(evaluateConfig(BEM_TRANSFER_CONFIG).status, 'PRODUCTION_DISABLED_IN_CODE');
});

test('allowlist builder accepts chain 97 only', () => {
  const spec = { chainId: 97, tokenContract: TOKEN, issuer: 'tapemind-owner-bsc-testnet-1', sequence: 1, issuedAt: '2026-12-20T06:00:00Z', expiresAt: '2026-12-27T06:00:00Z', recipients: [GOOD] };
  assert.equal(buildAllowlistPayload(spec).ok, true);
  for (const id of OTHER_TEST_CHAINS) {
    const r = buildAllowlistPayload({ ...spec, chainId: id });
    assert.equal(r.ok, false, String(id)); assert.ok(r.problems.some((p) => /not an accepted test network/.test(p)));
  }
});
