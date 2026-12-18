import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMock, runLiveShaped } from './helpers.js';
import { buildReport, renderText, reportHash, REPORT_FORMAT } from '../src/core/report.js';
import { DISCLAIMER } from '../src/core/verify.js';
import { verifyNetlistLocally } from '../src/core/verify.js';
import { normalizeSpec } from '../src/core/spec.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';
import { hexToBytes } from '../src/core/hex.js';

test('report carries everything needed to reproduce the check', async () => {
  const { r } = await runLiveShaped('popcount8');
  const rep = await buildReport(r);
  assert.equal(rep.format, REPORT_FORMAT);
  for (const k of ['chain', 'subject', 'circuit', 'implementation', 'netlist', 'spec', 'method', 'checks', 'counterexamples', 'warnings', 'errors', 'rpcStats', 'reproduce', 'disclaimer', 'tool', 'createdAt']) assert.ok(k in rep, k);
  assert.ok(rep.chain.block.number > 0 && rep.chain.block.time);
  assert.match(rep.netlist.sha256, /^0x[0-9a-f]{64}$/);
  assert.match(rep.spec.sha256, /^0x[0-9a-f]{64}$/);
  assert.equal(rep.disclaimer, DISCLAIMER);
  assert.equal(rep.reportSha256, await reportHash(rep));
});

test('report hash ignores creation time but changes with content', async () => {
  const { r } = await runLiveShaped('nand');
  const a = await buildReport(r, { createdAt: '2026-01-01T00:00:00Z' });
  const b = await buildReport(r, { createdAt: '2027-01-01T00:00:00Z' });
  assert.equal(a.reportSha256, b.reportSha256);
  const c = await buildReport({ ...r, mismatchCount: 1 }, { createdAt: '2026-01-01T00:00:00Z' });
  assert.notEqual(a.reportSha256, c.reportSha256);
});

test('mock reports are bannered as MOCK DATA in JSON and text', async () => {
  const { r } = await runMock('nand');
  const rep = await buildReport(r, { scenario: 'nand' });
  assert.equal(rep.result.status, 'MOCK_DATA');
  assert.match(rep.banner, /MOCK DATA/);
  const txt = renderText(rep);
  assert.ok(txt.startsWith('*** MOCK DATA'));
  assert.ok(!/RESULT: VERIFIED/.test(txt));
});

test('text report never calls anything safe, secure or guaranteed', async () => {
  for (const sc of ['nand', 'xor-vs-and', 'wide', 'rate-limit', 'impl-changed']) {
    const { r } = await runLiveShaped(sc);
    const txt = renderText(await buildReport(r)).replace(DISCLAIMER, '');
    assert.ok(!/\b(safe|secure|guaranteed?)\b/i.test(txt), sc);
  }
});

test('mismatch report lists counterexamples', async () => {
  const { r } = await runLiveShaped('xor-vs-and');
  const txt = renderText(await buildReport(r));
  assert.match(txt, /RESULT: MISMATCH/);
  assert.match(txt, /input 1 \[a=1 b=0\]\s+expected y=0\s+got y=1/);
});

test('RPC URLs with credentials are redacted in reports', async () => {
  const { r } = await runLiveShaped('nand');
  r.network.rpc = 'https://rpc.example/(credentials/query removed)';
  const rep = await buildReport(r);
  assert.ok(!JSON.stringify(rep).includes('apikey'));
});

test('local simulation is labelled LOCAL SIMULATION ONLY', async () => {
  const n = normalizeSpec(EXAMPLE_SPECS.nand2);
  const r = await verifyNetlistLocally({ netlistBytes: hexToBytes('0x00000002000003'), nIn: 2, nOut: 1, spec: n.spec });
  assert.equal(r.status, 'LOCAL_SIMULATION_ONLY');
  assert.equal(r.localOutcome, 'VERIFIED_AGAINST_SPEC');
  const rep = await buildReport(r);
  assert.match(rep.banner, /LOCAL SIMULATION ONLY/);
  assert.equal(rep.chain, null);
  const bad = await verifyNetlistLocally({ netlistBytes: hexToBytes('0x0300'), nIn: 2, nOut: 1, spec: n.spec });
  assert.equal(bad.localOutcome, 'UNSUPPORTED');
  const wrong = await verifyNetlistLocally({ netlistBytes: hexToBytes('0x00000002000003'), nIn: 2, nOut: 1, spec: normalizeSpec(EXAMPLE_SPECS.and2).spec });
  assert.equal(wrong.localOutcome, 'MISMATCH');
  assert.equal(wrong.counterexamples.length, 4);
});

test('sample reports print a reproduce command that runs from the project folder', async () => {
  const { execFileSync } = await import('node:child_process');
  const { readFileSync, mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const out = join(mkdtempSync(join(tmpdir(), 'tapemind-repro-')), 'r.json');
  for (const name of ['sample-mock-popcount8.json', 'sample-mock-mismatch.json']) {
    const sample = JSON.parse(readFileSync(join(root, 'examples/reports', name), 'utf8'));
    assert.match(sample.reproduce, /^node bin\/tapemind\.js verify /);
    assert.doesNotMatch(sample.reproduce, /npx/);
    const args = sample.reproduce.split(' ').slice(1);
    let code = 0;
    try { execFileSync(process.execPath, [...args, '--quiet', '--out', out], { cwd: root, stdio: 'ignore' }); }
    catch (e) { code = e.status; }
    assert.equal(code, 3, 'mock runs exit 3');
    const again = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(again.spec.sha256, sample.spec.sha256);
    assert.equal(again.result.status, 'MOCK_DATA');
    assert.equal(again.result.mockOutcome, sample.result.mockOutcome);
    assert.equal(again.netlist.sha256, sample.netlist.sha256);
  }
});
