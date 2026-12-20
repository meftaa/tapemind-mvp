import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWalletList, selectWallet, readAnnouncement, watchWallets, RECOGNISED } from '../../src/wallet/providers.js';
import { mockProvider } from './mocks.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ann = (provider, n, name, rdns, icon = 'data:image/svg+xml;base64,PHN2Zy8+') => ({ info: { uuid: uuid(n), name, rdns, icon }, provider });

test('discovery: EIP-6963 MetaMask and Bitget legacy namespace are listed with their own labels', () => {
  const mm = mockProvider(); const bg = mockProvider();
  const l = buildWalletList({ announcements: [ann(mm, 1, 'MetaMask', 'io.metamask')], legacy: { bitkeep: bg } });
  assert.deepEqual(l.wallets.map((w) => [w.id, w.label, w.recognised]), [['eip6963:' + uuid(1), 'MetaMask', 'metamask'], ['legacy:bitkeep', 'Bitget Wallet', 'bitget']]);
  assert.equal(mm.calls.length + bg.calls.length, 0, 'discovery sends no request to any wallet');
  assert.ok(RECOGNISED.every((r) => r.source.length > 20), 'each recognised label records its source');
});

test('discovery: several wallets require an explicit choice; nothing is picked by default', () => {
  const l = buildWalletList({ announcements: [ann(mockProvider(), 1, 'MetaMask', 'io.metamask'), ann(mockProvider(), 2, 'Other Wallet', 'com.example.wallet')] });
  assert.equal(l.wallets.length, 2);
  assert.equal(selectWallet(l, null), null);
  assert.equal(selectWallet(l, undefined), null);
  assert.equal(selectWallet(l, 'eip6963:nope'), null);
  assert.equal(selectWallet(l, 'eip6963:' + uuid(2)).label, 'Other Wallet');
  assert.equal(selectWallet(l, 'eip6963:' + uuid(2)).recognised, null, 'an unknown wallet is never labelled MetaMask or Bitget');
});

test('discovery: window.ethereum is never labelled MetaMask, even with isMetaMask set', () => {
  const p = mockProvider(); p.isMetaMask = true; p.isBitKeep = true;
  const l = buildWalletList({ legacy: { ethereum: p } });
  assert.equal(l.wallets.length, 1);
  assert.equal(l.wallets[0].recognised, null);
  assert.match(l.wallets[0].label, /Unidentified browser wallet/);
});

test('discovery: the same provider found by several routes is listed once', () => {
  const p = mockProvider();
  const l = buildWalletList({ announcements: [ann(p, 1, 'MetaMask', 'io.metamask'), ann(p, 1, 'MetaMask', 'io.metamask')], legacy: { ethereum: p, bitkeep: p } });
  assert.equal(l.wallets.length, 1);
  assert.equal(l.wallets[0].recognised, 'metamask');
});

test('discovery: tampering signs are refused (same uuid, two claimants of io.metamask)', () => {
  const l1 = buildWalletList({ announcements: [ann(mockProvider(), 1, 'MetaMask', 'io.metamask'), ann(mockProvider(), 1, 'MetaMask', 'io.metamask')] });
  assert.equal(l1.wallets.length, 0, 'two providers with one uuid: both dropped');
  assert.match(l1.rejected[0].reason, /two different providers/);
  const l2 = buildWalletList({ announcements: [ann(mockProvider(), 1, 'MetaMask', 'io.metamask'), ann(mockProvider(), 2, 'MetaMask', 'io.metamask')] });
  assert.equal(l2.wallets.length, 2);
  assert.ok(l2.wallets.every((w) => w.recognised === null && w.ambiguousRecognition), 'two claimants: neither gets the MetaMask label');
});

test('discovery: malformed announcements are rejected; unsafe icons and control characters are dropped', () => {
  const p = mockProvider();
  for (const d of [null, {}, { info: {}, provider: p }, { info: { uuid: 'x', name: 'A', rdns: 'a.b' }, provider: p }, { info: { uuid: uuid(1), name: 'A', rdns: 'nodots' }, provider: p }, { info: { uuid: uuid(1), name: '  ', rdns: 'a.b' }, provider: p }, { info: { uuid: uuid(1), name: 'A', rdns: 'a.b' }, provider: {} }]) {
    assert.equal(readAnnouncement(d).ok, false);
  }
  const r = readAnnouncement({ info: { uuid: uuid(3), name: 'Me\u202eta\u0000Mask', rdns: 'Com.Example', icon: 'https://evil.example/x.svg' }, provider: p });
  assert.equal(r.info.name, 'MetaMask');
  assert.equal(r.info.icon, null);
  assert.equal(r.info.rdns, 'com.example');
  const l = buildWalletList({ legacy: { bitkeep: { notAProvider: true } } });
  assert.equal(l.wallets.length, 0);
  assert.equal(l.rejected[0].source, 'legacy-bitkeep');
});

test('discovery: watchWallets asks wallets to announce and updates the list on each announcement', () => {
  const win = new EventTarget(); win.Event = Event;
  let requested = 0; win.addEventListener('eip6963:requestProvider', () => { requested++; });
  const seen = [];
  const stop = watchWallets(win, (l) => seen.push(l.wallets.length));
  const ev = new Event('eip6963:announceProvider'); ev.detail = ann(mockProvider(), 7, 'MetaMask', 'io.metamask');
  win.dispatchEvent(ev);
  stop();
  const ev2 = new Event('eip6963:announceProvider'); ev2.detail = ann(mockProvider(), 8, 'X', 'x.y');
  win.dispatchEvent(ev2);
  assert.equal(requested, 1);
  assert.deepEqual(seen, [0, 1]);
});
