import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeConnection, describeVerification, describeConfirmation } from '../../src/wallet/view.js';
import { createWalletConnection } from '../../src/wallet/connection.js';
import { verifyRecipient } from '../../src/wallet/verification.js';
import { preflightTransfer } from '../../src/wallet/transfer.js';
import { mockProvider, walletEntry, registryConfig, mockReader, NOW, MOCK_CHAIN, GOOD } from './mocks.js';

test('view: connection shows wallet name, short address, network and the wrong-network explanation', async () => {
  const c = createWalletConnection(walletEntry(mockProvider({ chainId: 56 })), { expectedChainId: MOCK_CHAIN });
  await c.connect();
  const d = describeConnection(c.snapshot());
  assert.equal(d.state, 'Connected');
  const m = Object.fromEntries(d.lines);
  assert.equal(m.Wallet, 'Test wallet');
  assert.equal(m.Account, '0x1111…1111');
  assert.equal(m.Network, 'chain 56');
  assert.match(m['Network check'], /Wrong network: the wallet is on chain 56, the token is configured on chain 97\..*TapeMind does not switch it/);
  assert.equal(describeConnection(null).state, 'No wallet selected');
});

test('view: verification shows source, check time, block and the meaning of "verified"', async () => {
  const r = await verifyRecipient({ config: registryConfig(), chainId: MOCK_CHAIN, recipient: GOOD, deps: { now: () => NOW, walletReader: mockReader() } });
  const d = describeVerification(r);
  assert.equal(d.headline, 'Verified by the configured source');
  const m = Object.fromEntries(d.lines);
  assert.match(m.Source, /onchain-registry/);
  assert.equal(m['Checked at'], '2026-12-19T12:00:00.000Z');
  assert.match(m['Block (connected wallet)'], /^1000 0x/);
  assert.match(d.meaning, /not identity\/KYC/);
});

test('view: confirmation screen lists chain, token, recipient, status and source, amount, fee and total', async () => {
  const c = createWalletConnection(walletEntry(mockProvider()), { expectedChainId: MOCK_CHAIN });
  await c.connect();
  const { prepared } = await preflightTransfer({ config: registryConfig(), connection: c, recipient: GOOD, amount: '7', deps: { now: () => NOW } });
  const v = describeConfirmation(prepared);
  assert.equal(v.title, 'TESTNET: Send 7 TMTEST (TEST TOKEN - NOT BEM)?');
  assert.match(Object.fromEntries(v.lines).Token, /^TEST TOKEN - NOT BEM: an owner-deployed test token with no value\. It is not TapeOut's BEM\.$/);
  assert.equal(Object.fromEntries(v.lines).Mode, 'TESTNET ONLY (owner-declared test network)');
  assert.equal(Object.fromEntries(v.lines).Network, 'BSC Testnet, chain 97');
  const keys = v.lines.map(([k]) => k);
  for (const k of ['Mode', 'Token', 'Network', 'Token contract', 'From', 'Recipient', 'Recipient status', 'Amount', 'Estimated fee', 'Maximum fee', 'Total']) assert.ok(keys.includes(k), k);
  const m = Object.fromEntries(v.lines);
  assert.equal(m['Estimated fee'], 'about 0.000052 MOCK (52000 gas × 1 gwei = 52000000000000 wei)');
  assert.match(m['Maximum fee'], /^0\.0000572 MOCK \(gas limit 57200 × 1 gwei\)\. This gas limit and price are sent to your wallet as its suggested fee/);
  assert.equal(m.Total, '7 TMTEST + about 0.000052 MOCK fee (at most 0.0000572 MOCK)');
  assert.match(m['Recipient status'], /^VERIFIED — onchain-registry/);
  assert.match(v.note, /TapeMind does not sign or send anything by itself/);
});
