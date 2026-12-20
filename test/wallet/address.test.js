import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAddress, requireAddress, toChecksumAddress, shortAddress, parseChainId } from '../../src/wallet/address.js';

test('wallet address: valid forms are accepted and normalised to lowercase', () => {
  const lower = '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed';
  assert.deepEqual(parseAddress(lower), { ok: true, address: lower, checksum: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed' });
  // EIP-55 reference vector
  assert.equal(parseAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed').address, lower);
  assert.equal(parseAddress('0x5AAEB6053F3E94C9B9A09F33669435E7EF1BEAED').address, lower);
  assert.equal(toChecksumAddress(lower), '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  assert.equal(shortAddress(lower), '0x5aAe…eAed');
});

test('wallet address: malformed recipients are rejected with a reason', () => {
  const bad = {
    NOT_A_STRING: [null, undefined, 12, {}],
    WHITESPACE: [' 0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed', '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed\n'],
    FORMAT: ['', '0x', '5aaeb6053f3e94c9b9a09f33669435e7ef1beaed', '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beae', '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed00', '0X5aaeb6053f3e94c9b9a09f33669435e7ef1beaed', '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaeg', 'alice.eth', 'MetaMask: Alice'],
    ZERO_ADDRESS: ['0x0000000000000000000000000000000000000000'],
    BAD_CHECKSUM: ['0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD', '0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'],
  };
  for (const [code, list] of Object.entries(bad)) for (const v of list) {
    const r = parseAddress(v);
    assert.equal(r.ok, false, String(v));
    assert.equal(r.code, code, String(v));
  }
  assert.throws(() => requireAddress('0x12', 'recipient'), /recipient/);
});

test('wallet chain ID parsing is strict', () => {
  assert.equal(parseChainId('0x38'), 56);
  assert.equal(parseChainId(56), 56);
  for (const v of ['0x0', '56', '0x', '0xzz', -1, 0, 1.5, null, '0x' + 'f'.repeat(14)]) assert.equal(parseChainId(v), null, String(v));
});
