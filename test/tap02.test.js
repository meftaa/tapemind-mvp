// Official TAP-02 test vectors (TapeOutProtocol/TAPs, TAPs/tap02/vectors.json), pinned by SHA-256.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { hexToBytes, bytesToHex } from '../src/core/hex.js';
import { load, beat, pack, unpack, unpackOutputStrict, evalComb, decode, LimitError, IllFormedError } from '../src/core/tap02.js';

const RAW = readFileSync(new URL('../fixtures/tap02-vectors.json', import.meta.url));
const V = JSON.parse(RAW);

test('vector file matches the SHA-256 pinned in TAP-02', () => {
  assert.equal(createHash('sha256').update(RAW).digest('hex'), '1a02f5cf991c130a22dc6cc6ee93d0f8fe0720afed081665fa8b8018aefd203b');
});

function resolverFor(refs) {
  const loaded = new Map();
  for (const r of refs) loaded.set(`${r.cpu.toLowerCase()}#${BigInt(r.id)}`, load(hexToBytes(r.netlist), r.nIn, r.nOut));
  return (cpu, id) => loaded.get(`${cpu}#${id}`) ?? null;
}
const bits = (hex, n) => unpack(hexToBytes(hex), n);

for (const c of V.valid) {
  test(`valid vector ${c.name}`, () => {
    const circ = load(hexToBytes(c.netlist), c.nIn, c.nOut, resolverFor(c.refs));
    assert.equal(circ.nState, c.nState);
    if (c.truthTable) for (const row of c.truthTable) {
      const out = beat(circ, [], bits(row.inputs, c.nIn)).outputs;
      assert.equal(bytesToHex(pack(out), false), row.outputs, `inputs ${row.inputs}`);
    }
    if (c.beats) for (const b of c.beats) {
      const r = beat(circ, bits(b.state, c.nState), bits(b.inputs, c.nIn));
      assert.equal(bytesToHex(pack(r.outputs), false), b.outputs);
      assert.equal(bytesToHex(pack(r.newState), false), b.newState);
    }
  });
}

for (const c of V.illFormed) {
  test(`ill-formed vector ${c.name} is rejected with the reference reason`, () => {
    assert.throws(() => load(hexToBytes(c.netlist), c.nIn, c.nOut, resolverFor(c.refs)), (e) => e instanceof IllFormedError && e.message === c.reason);
  });
}

test('packing edge cases: inputs read leniently like the deployed evaluator', () => {
  const nand = V.valid.find((c) => c.name === V.packingEdgeCases.circuit);
  const circ = load(hexToBytes(nand.netlist), nand.nIn, nand.nOut);
  for (const k of V.packingEdgeCases.cases) {
    const out = beat(circ, [], unpack(hexToBytes(k.inputs), 2)).outputs;
    assert.equal(bytesToHex(pack(out), false), k.outputs, k.case);
  }
});

test('outputs are checked strictly: exact length and zero padding', () => {
  assert.deepEqual(unpackOutputStrict(Uint8Array.of(0x01), 1), { ok: true, bits: [1] });
  assert.equal(unpackOutputStrict(Uint8Array.of(0x03), 1).ok, false);
  assert.equal(unpackOutputStrict(Uint8Array.of(0x01, 0x00), 1).ok, false);
  assert.equal(unpackOutputStrict(new Uint8Array(0), 1).ok, false);
  assert.equal(unpackOutputStrict(Uint8Array.of(0xff), 8).ok, true);
});

test('popcount #3151 bytes compute popcount for all 256 inputs', () => {
  const c = V.valid.find((x) => x.name === 'popcount8_3151');
  const circ = load(hexToBytes(c.netlist), 8, 4);
  for (let x = 0; x < 256; x++) assert.equal(evalComb(circ, x), BigInt(x.toString(2).split('').filter((d) => d === '1').length));
});

test('tool limits stop oversized netlists before simulation', () => {
  const big = new Uint8Array(7 * 50).fill(0);
  for (let i = 0; i < 50; i++) { big[i * 7 + 3] = 0; big[i * 7 + 6] = 0; }
  assert.throws(() => decode(big, 2, { maxNetlistBytes: 100, maxElements: 10 }), LimitError);
  assert.throws(() => decode(big, 2, { maxNetlistBytes: 1e6, maxElements: 10 }), LimitError);
  assert.throws(() => load(Uint8Array.of(0x00, 0, 0, 2, 0, 0, 3), 2, 1, null, { maxNetlistBytes: 100, maxElements: 10, maxTotalGates: 0, maxRefDepth: 4, maxStateBits: 10 }), LimitError);
});
