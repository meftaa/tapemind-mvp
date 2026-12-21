import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checkTime, updatedPins } from '../../scripts/stage-renewal.js';

test('owner rollout tool: inclusive start, exclusive deadline, invalid clocks refused', () => {
  const start = Date.parse('2026-12-26T08:55:00Z');
  const end = Date.parse('2026-12-27T09:07:00Z');
  for (const t of [start - 1, end, end + 1, Infinity, NaN, null]) assert.throws(() => checkTime(t), /Outside/);
  for (const t of [start, start + 300000, end - 1]) assert.doesNotThrow(() => checkTime(t));
});

test('owner rollout tool: only the two dates and exact file hash can move, changed tests refused', () => {
  const read = (name) => readFileSync(new URL(name, import.meta.url));
  const hash = (file) => createHash('sha256').update(read(file)).digest('hex');
  const first = hash('./fixtures/seq1.signed.json');
  const second = hash('../../allowlist/pending/bsc-testnet-allowlist-seq2.signed.json');
  const active = hash('../../allowlist/bsc-testnet-allowlist.json');
  const contents = read('./shipped-allowlist.test.js').toString('utf8');
  const pins = [
    [first, second],
    ['2026-12-21T00:00:00Z', '2026-12-28T00:00:00Z'],
    ['2026-12-27T10:00:00Z', '2027-01-02T09:00:00Z'],
  ];
  const original = active === second ? pins.reduce((s, [a,b]) => s.replace(b,a), contents) : contents;
  const changed = updatedPins(original);
  assert.equal(changed, pins.reduce((s, [a,b]) => s.replace(a,b), original));
  assert.equal(contents, active === second ? changed : original);
  assert.throws(() => updatedPins(original + ' '), /Unexpected/);
  assert.throws(() => updatedPins(changed), /Unexpected/);
});
