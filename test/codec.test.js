import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keccak256, selectorOf } from '../src/core/keccak.js';
import { decodeBytes, decodeBool, decodeAddress, decodeWords, decodeRevertReason, encodeBytesReturn, encodeRevert, MalformedDataError, encodeCall } from '../src/core/abi.js';
import { hexToBytes, normalizeAddress, parseUint, redactUrl, InputError, canonicalJson } from '../src/core/hex.js';
import { FUNCTIONS, ERC1967_IMPLEMENTATION_SLOT } from '../src/core/adapter.js';

test('keccak256 known answers', () => {
  assert.equal(keccak256(''), '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccak256('abc'), '0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
});

test('every selector used matches its signature (and the TAP-02 published selectors)', () => {
  for (const f of Object.values(FUNCTIONS)) assert.equal(selectorOf(f.sig), f.sel, f.sig);
  const tap02 = { 'circuitInfo(uint256)': '0x084d60f1', 'netlist(uint256)': '0x3fc4be56', 'eval(uint256,bytes)': '0x934d06ea', 'nextId()': '0x61b8ce8c' };
  for (const [sig, sel] of Object.entries(tap02)) assert.equal(selectorOf(sig), sel);
});

test('no state-changing function is reachable through the adapter table', () => {
  const sigs = Object.values(FUNCTIONS).map((f) => f.sig.split('(')[0]);
  for (const bad of ['tapeout', 'transfer', 'transferFrom', 'approve', 'setApprovalForAll', 'safeTransferFrom', 'step', 'upgradeTo', 'upgradeToAndCall']) assert.ok(!sigs.includes(bad), bad);
});

test('ERC-1967 implementation slot', () => {
  assert.equal((BigInt(keccak256('eip1967.proxy.implementation')) - 1n).toString(16).padStart(64, '0'), ERC1967_IMPLEMENTATION_SLOT.slice(2));
});

test('ABI bytes decoding is strict', () => {
  const good = encodeBytesReturn(Uint8Array.of(1, 2, 3));
  assert.deepEqual([...decodeBytes(good)], [1, 2, 3]);
  assert.throws(() => decodeBytes('0x'), MalformedDataError);
  assert.throws(() => decodeBytes(good.slice(0, -2)), MalformedDataError);
  assert.throws(() => decodeBytes(good + '00'), MalformedDataError, 'odd trailing data');
  assert.throws(() => decodeBytes('0x' + '0'.repeat(62) + '40' + '0'.repeat(64)), MalformedDataError, 'bad offset');
  const badPad = good.slice(0, -2) + '01';
  assert.throws(() => decodeBytes(badPad), MalformedDataError, 'non-zero padding');
  assert.throws(() => decodeBytes(encodeBytesReturn(new Uint8Array(100)), { maxLen: 10 }), MalformedDataError);
});

test('bool, address and word decoders reject dirty data', () => {
  assert.equal(decodeBool('0x' + '0'.repeat(63) + '1'), true);
  assert.throws(() => decodeBool('0x' + '0'.repeat(63) + '2'), MalformedDataError);
  assert.throws(() => decodeAddress('0x' + 'f'.repeat(64)), MalformedDataError);
  assert.throws(() => decodeWords('0x' + '0'.repeat(55) + '100000000' + '0'.repeat(64 * 3), 4, 32), MalformedDataError, 'word above uint32');
  assert.throws(() => decodeWords('0x' + '0'.repeat(64 * 3), 4, 32), MalformedDataError, 'too short');
  assert.equal(decodeWords('0x' + '0'.repeat(56) + 'ffffffff' + '0'.repeat(64 * 3), 4, 32)[0], 0xffffffffn);
  assert.equal(decodeRevertReason(encodeRevert('has latch: use step')), 'has latch: use step');
});

test('calldata encoding of eval(id, bytes)', () => {
  const cd = encodeCall('0x934d06ea', [3151], [Uint8Array.of(0x03)]);
  assert.equal(cd, '0x934d06ea' + (3151).toString(16).padStart(64, '0') + '40'.padStart(64, '0') + '1'.padStart(64, '0') + '03'.padEnd(64, '0'));
});

test('input validation', () => {
  assert.throws(() => hexToBytes('0x123'), InputError);
  assert.throws(() => hexToBytes('0xzz'), InputError);
  assert.throws(() => hexToBytes('0x' + '00'.repeat(20), { maxBytes: 10 }), InputError);
  assert.throws(() => normalizeAddress('0x1234'), InputError);
  assert.throws(() => normalizeAddress('0x' + 'g'.repeat(40)), InputError);
  assert.equal(normalizeAddress('0xB1024B89886B9A34AA4FF5F31C411D708B20A14C'), '0xb1024b89886b9a34aa4ff5f31c411d708b20a14c');
  for (const bad of ['-1', '1.5', 'abc', '', '9007199254740993', '0x10']) assert.throws(() => parseUint(bad, { min: 1 }), InputError, bad);
  assert.equal(parseUint('3151', { min: 1 }), 3151);
});

test('RPC URLs are redacted before they reach a report', () => {
  const r = redactUrl('https://user:secret@rpc.example.com/v1/KEY?apikey=abc');
  assert.ok(!r.includes('secret') && !r.includes('apikey') && !r.includes('abc'));
});

test('canonical JSON is key-order independent', () => {
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] }), canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 }));
});
