import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWalletConnection, READ_METHODS, CONNECT_METHODS, rawProviderOf } from '../../src/wallet/connection.js';
import { mockProvider, walletEntry, ACCOUNT, ACCOUNT_2, MOCK_CHAIN } from './mocks.js';

test('connect: nothing is requested before the user connects; connecting asks only eth_requestAccounts then eth_chainId', async () => {
  const p = mockProvider();
  const c = createWalletConnection(walletEntry(p), { expectedChainId: MOCK_CHAIN });
  assert.equal(p.calls.length, 0);
  assert.equal(c.snapshot().status, 'DISCONNECTED');
  const s = await c.connect();
  assert.deepEqual(p.methods(), ['eth_requestAccounts', 'eth_chainId']);
  assert.deepEqual(CONNECT_METHODS, ['eth_requestAccounts', 'eth_chainId']);
  assert.equal(s.status, 'CONNECTED');
  assert.equal(s.account, ACCOUNT);
  assert.equal(s.chainId, MOCK_CHAIN);
  assert.equal(s.network.status, 'MATCH');
  assert.equal(s.walletLabel, 'Test wallet');
});

test('connect: user rejection, empty and malformed answers leave the wallet disconnected', async () => {
  const rej = mockProvider({ fail: { eth_requestAccounts: Object.assign(new Error('User rejected'), { code: 4001 }) } });
  const c1 = createWalletConnection(walletEntry(rej));
  await assert.rejects(c1.connect(), (e) => e.code === 'REJECTED_BY_USER');
  assert.equal(c1.snapshot().status, 'DISCONNECTED');
  assert.equal(rawProviderOf(c1), null);
  for (const [opts, code] of [[{ accounts: [] }, 'NO_ACCOUNT'], [{ accounts: ['0x12'] }, 'MALFORMED_ACCOUNT'], [{ chainId: 0 }, 'MALFORMED_CHAIN']]) {
    const c = createWalletConnection(walletEntry(mockProvider(opts)));
    await assert.rejects(c.connect(), (e) => e.code === code);
    assert.equal(c.snapshot().status, 'DISCONNECTED');
  }
});

test('account change: new account, new generation; empty account list disconnects', async () => {
  const p = mockProvider();
  const c = createWalletConnection(walletEntry(p));
  await c.connect();
  const g = c.snapshot().generation;
  const events = []; c.subscribe((s, ev) => events.push(ev));
  p.emit('accountsChanged', [ACCOUNT_2]);
  assert.equal(c.snapshot().account, ACCOUNT_2);
  assert.ok(c.snapshot().generation > g);
  assert.equal(c.snapshot().reason, 'ACCOUNT_CHANGED');
  p.emit('accountsChanged', ['not an address']);
  assert.equal(c.snapshot().status, 'DISCONNECTED');
  assert.equal(c.snapshot().account, null);
  assert.equal(p.listenerCount('accountsChanged'), 0, 'listeners removed when the wallet drops');
  assert.deepEqual(events, ['accountsChanged', 'disconnected']);
  const c2 = createWalletConnection(walletEntry(mockProvider()));
  await c2.connect();
  const p2 = rawProviderOf(c2); p2.emit('accountsChanged', []);
  assert.equal(c2.snapshot().reason, 'WALLET_LOCKED_OR_ACCESS_REMOVED');
  assert.equal(rawProviderOf(c2), null);
});

test('network change and wallet disconnect event clear stale state', async () => {
  const p = mockProvider();
  const c = createWalletConnection(walletEntry(p), { expectedChainId: MOCK_CHAIN });
  await c.connect();
  const g = c.snapshot().generation;
  p.emit('chainChanged', '0x38');
  assert.equal(c.snapshot().chainId, 56);
  assert.ok(c.snapshot().generation > g);
  assert.deepEqual({ ...c.snapshot().network }, { status: 'MISMATCH', chainId: 56, expectedChainId: MOCK_CHAIN });
  assert.ok(!p.methods().some((m) => /switch|addEthereumChain/i.test(m)), 'TapeMind never switches the network');
  p.emit('chainChanged', 'garbage');
  assert.equal(c.snapshot().status, 'DISCONNECTED');
  const p3 = mockProvider(); const c3 = createWalletConnection(walletEntry(p3)); await c3.connect();
  p3.emit('disconnect', { code: 4900 });
  assert.equal(c3.snapshot().status, 'DISCONNECTED');
  assert.equal(c3.snapshot().reason, 'WALLET_DISCONNECTED');
});

test('wrong network: explained, never switched; no configured chain is reported as such', async () => {
  const c = createWalletConnection(walletEntry(mockProvider({ chainId: 56 })), { expectedChainId: MOCK_CHAIN });
  await c.connect();
  assert.equal(c.snapshot().network.status, 'MISMATCH');
  const c2 = createWalletConnection(walletEntry(mockProvider()), { expectedChainId: null });
  await c2.connect();
  assert.equal(c2.snapshot().network.status, 'NO_CONFIGURED_CHAIN');
});

test('explicit disconnect clears account, chain and listeners and bumps the generation', async () => {
  const p = mockProvider();
  const c = createWalletConnection(walletEntry(p));
  await c.connect();
  const g = c.snapshot().generation;
  assert.equal(p.listenerCount('chainChanged'), 1);
  const s = c.disconnect();
  assert.equal(s.status, 'DISCONNECTED');
  assert.equal(s.account, null);
  assert.equal(s.chainId, null);
  assert.ok(s.generation > g);
  assert.equal(p.listenerCount('chainChanged'), 0);
  assert.equal(rawProviderOf(c), null);
  p.emit('accountsChanged', [ACCOUNT_2]);
  assert.equal(c.snapshot().account, null, 'events after disconnect are ignored');
  await assert.rejects(c.read('eth_chainId'), (e) => e.code === 'NOT_CONNECTED');
});

test('the wallet reader is read-only: signing, permission, chain-switch and send methods are refused before reaching the wallet', async () => {
  const p = mockProvider();
  const c = createWalletConnection(walletEntry(p));
  await c.connect();
  const before = p.calls.length;
  for (const m of ['personal_sign', 'eth_sign', 'eth_signTypedData_v4', 'eth_signTransaction', 'eth_sendTransaction', 'eth_sendRawTransaction', 'wallet_switchEthereumChain', 'wallet_addEthereumChain', 'wallet_requestPermissions', 'wallet_revokePermissions', 'wallet_watchAsset', 'eth_requestAccounts', 'eth_accounts', 'eth_getEncryptionPublicKey']) {
    await assert.rejects(c.read(m, []), (e) => e.code === 'METHOD_REFUSED', m);
  }
  assert.equal(p.calls.length, before, 'no refused method reached the wallet');
  assert.ok(READ_METHODS.every((m) => /^eth_(chainId|blockNumber|getBlockByNumber|getCode|call|estimateGas|gasPrice)$/.test(m)));
  assert.equal(await c.read('eth_chainId'), '0x' + MOCK_CHAIN.toString(16));
});

test('a second connect request while one is open is refused; disconnect during connect cancels it', async () => {
  let release;
  const p = mockProvider();
  const orig = p.request;
  p.request = (a) => (a.method === 'eth_requestAccounts' ? new Promise((r) => { release = () => r([ACCOUNT]); }) : orig(a));
  const c = createWalletConnection(walletEntry(p));
  const pending = c.connect();
  await assert.rejects(c.connect(), (e) => e.code === 'REQUEST_ALREADY_PENDING');
  c.disconnect();
  release();
  await assert.rejects(pending, (e) => e.code === 'CANCELLED');
  assert.equal(c.snapshot().status, 'DISCONNECTED');
  assert.equal(rawProviderOf(c), null);
});
