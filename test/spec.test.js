import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSpec, compileSpec, specHash, specTable } from '../src/core/spec.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';
import { InputError } from '../src/core/hex.js';

test('every example spec is valid and has the advertised table', async () => {
  for (const [k, s] of Object.entries(EXAMPLE_SPECS)) assert.doesNotThrow(() => normalizeSpec(s), k);
  const t = (k) => specTable(normalizeSpec(EXAMPLE_SPECS[k]).spec).map(Number);
  assert.deepEqual(t('nand2'), [1, 1, 1, 0]);
  assert.deepEqual(t('and2'), [0, 0, 0, 1]);
  assert.deepEqual(t('xor2'), [0, 1, 1, 0]);
  const cap = specTable(normalizeSpec(EXAMPLE_SPECS['spend-cap']).spec);
  for (let x = 0; x < 256; x++) assert.equal(cap[x], (x & 15) <= (x >> 4) ? 1n : 0n);
  const ad = specTable(normalizeSpec(EXAMPLE_SPECS['allow-deny']).spec).map(Number);
  assert.deepEqual(ad.map((v, x) => v ? x : -1).filter((x) => x >= 0), [0b0101]);
});

test('expression precedence: not > and > xor > or', () => {
  const s = normalizeSpec({ inputs: ['a', 'b', 'c'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a | b & !c' } } }).spec;
  const f = compileSpec(s);
  for (let x = 0; x < 8; x++) { const a = x & 1, b = (x >> 1) & 1, c = (x >> 2) & 1; assert.equal(f(x), BigInt(a | (b & (1 - c)))); }
});

test('malformed specs are rejected with a clear error', () => {
  const bad = [
    '{not json', '[]', 'null', {}, { builtin: 'NOPE' },
    { format: 'tapemind-spec/9', builtin: 'NAND2' },
    { kind: 'sequential', builtin: 'NAND2' },
    { inputs: ['a', 'a'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a' } } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a and b' } } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a and (' } } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a; drop' } } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'expr', outputs: {} } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'table', rows: [0] } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'table', rows: [0, 2] } },
    { inputs: ['a', 'b'], outputs: ['y'], definition: { type: 'compare', op: '<=>', left: { lsb: 0, width: 1 }, right: { lsb: 1, width: 1 } } },
    { inputs: ['a', 'b'], outputs: ['y'], definition: { type: 'compare', op: '<=', left: { lsb: 0, width: 3 }, right: { lsb: 1, width: 1 } } },
    { inputs: Array.from({ length: 17 }, (_, i) => 'i' + i), outputs: ['y'], definition: { type: 'expr', outputs: { y: 'i0' } } },
    { inputs: ['__proto__'], outputs: ['y'], definition: { type: 'expr', outputs: { y: '1' } } },
    { builtin: 'NAND2', inputSemantics: { zz: 'x' } },
    { inputs: ['a'], outputs: ['y'], definition: { type: 'expr', outputs: { y: '('.repeat(100) + 'a' + ')'.repeat(100) } } },
  ];
  for (const b of bad) assert.throws(() => normalizeSpec(b), InputError, JSON.stringify(b).slice(0, 80));
});

test('spec hash is stable and changes with the definition', async () => {
  const a = normalizeSpec(EXAMPLE_SPECS.nand2).spec;
  const b = normalizeSpec(JSON.parse(JSON.stringify(EXAMPLE_SPECS.nand2))).spec;
  assert.equal(await specHash(a), await specHash(b));
  assert.notEqual(await specHash(a), await specHash(normalizeSpec(EXAMPLE_SPECS.and2).spec));
});

test('unused inputs produce a warning, not silence', () => {
  const { warnings } = normalizeSpec({ inputs: ['a', 'b'], outputs: ['y'], definition: { type: 'expr', outputs: { y: 'a' } } });
  assert.ok(warnings.some((w) => w.includes("'b'")));
});
