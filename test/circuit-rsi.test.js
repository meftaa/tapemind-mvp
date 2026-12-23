import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proposeRSI } from '../src/core/circuit-rsi.js';
import { reportHash } from '../src/core/report.js';
import { sha256Hex, canonicalJson, hexToBytes, bytesToHex } from '../src/core/hex.js';
import { load, evalComb } from '../src/core/tap02.js';

const { review } = JSON.parse(readFileSync(new URL('../evidence/mobile.json', import.meta.url), 'utf8'));
const report = review.reports[0],
  watch = review.watch;
async function variant(edit) {
  const r = structuredClone(report);
  await edit(r);
  r.reportSha256 = await reportHash(r);
  return r;
}
test('RSI removes four redundant NAND records and reproduces all four output bits at every input', async () => {
  const initial = structuredClone({ report, watch });
  const result = await proposeRSI({ report, watch });
  assert.equal(result.status, 'PROPOSED');
  assert.equal(result.checked, 256);
  assert.deepEqual(result.before, { gates: 55, depth: 16 });
  assert.deepEqual(result.after, { gates: 51, depth: 16 });
  assert.equal(result.selfApproved, false);
  assert.equal(result.automaticChanges, false);
  assert.ok(result.warnings.some((w) => w.includes('sealed')));
  assert.deepEqual(initial, { report, watch });
  const { proposalSha256, ...body } = result;
  assert.equal(proposalSha256, await sha256Hex(canonicalJson(body)));
  const c = load(hexToBytes(result.candidate.hex), 8, 4);
  for (let i = 0; i < 256; i++) assert.equal(Number(evalComb(c, i)), i.toString(2).split('1').length - 1);
});

test('RSI rejects protected targets, requests to apply, damaged live reports and incomplete checks', async () => {
  for (const request of [
    { report, target: 'guardian' },
    { report, apply: true },
    { report: null },
    { report: { ...report, mode: 'mock' } },
    { report: { ...report, reportSha256: 'bad' } },
    { report: await variant((r) => r.method.coverage.checked--) },
    { report: await variant((r) => r.method.differential.agreed--) },
    { report: await variant((r) => (r.netlist.hex = '0x00')) },
    { report: await variant((r) => (r.chain.reportedChainId = 97)) },
  ]) {
    const result = await proposeRSI(request);
    assert.equal(result.status, 'REFUSED');
    assert.equal(result.candidate, null);
  }
});

test('RSI refuses a foreign, stale or drifting watcher, and labels missing watcher', async () => {
  const without = await proposeRSI({ report });
  assert.match(without.warnings.join(' '), /No watcher/);
  for (const edit of [
    (w) => w.target.circuitId++,
    (w) => (w.overall = 'FAIL'),
    (w) => (w.observed.netlistSha256 = 'bad'),
    (w) => (w.observed.blockNumber = 1),
    (w) => (w.observed.factoryImplementation = 'bad'),
    (w) => (w.checks = []),
  ]) {
    const modified = structuredClone(watch);
    edit(modified);
    assert.equal((await proposeRSI({ report, watch: modified })).status, 'REFUSED');
  }
});

test('RSI detects an altered output even with recomputed digests and emits a counterexample', async () => {
  const altered = await variant(async (r) => {
    const bytes = hexToBytes(r.netlist.hex);
    bytes.fill(0, bytes.length - 6);
    r.netlist.hex = bytesToHex(bytes);
    r.netlist.sha256 = await sha256Hex(bytes);
  });
  const result = await proposeRSI({ report: altered });
  assert.equal(result.status, 'REFUSED');
  assert.equal(result.counterexample.input, 0);
  assert.equal(result.counterexample.expected, '0');
  assert.equal(result.candidate, null);
});

test('RSI does not invent a gain on an already pruned netlist', async () => {
  const { candidate } = await proposeRSI({ report });
  const fixture = await variant((r) => {
    // Synthetic fixture for the fixed point. No deployed change is claimed.
    Object.assign(r.netlist, { hex: candidate.hex, sha256: candidate.sha256, bytes: 51 * 7 });
    r.circuit.gateCount = 51;
  });
  const response = await proposeRSI({ report: fixture });
  assert.equal(response.status, 'NO_GAIN');
  assert.equal(response.checked, 256);
  assert.equal(response.candidate, null);
});
