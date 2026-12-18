// Local Sandbox/Arena (src/arena): compare candidates for one explicit spec, correctness first.
// LOCAL ONLY — NOT TAPED OUT. These tests use their own packing and their own reference
// (amount <= cap on plain integers) where possible, so they do not just repeat the code under test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, beat } from '../src/core/tap02.js';
import { hexToBytes, bytesToHex } from '../src/core/hex.js';
import { normalizeSpec, specHash } from '../src/core/spec.js';
import { CONSTRUCTIONS, compileConstruction } from '../src/candidate/compiler.js';
import { checkCandidate } from '../src/candidate/check.js';
import { artifactHash } from '../src/candidate/artifact.js';
import * as arenaModule from '../src/arena/arena.js';
import {
  runArena, arenaJson, renderArenaText, builtinArenaCandidates, makeArenaCandidate, candidateFileHash, arenaReportHash, arenaAccepts,
  ARENA_STATUS, ARENA_STAGE, ARENA_REPORT_FORMAT, OUTCOME, CANDIDATE_STATUS, METRICS_LABEL,
} from '../src/arena/arena.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_FILE = join(ROOT, 'examples', 'specs', 'spend-cap.json');
const specText = () => readFileSync(SPEC_FILE, 'utf8');
const sha = (b) => '0x' + createHash('sha256').update(b).digest('hex');
const SPEC_SHA = '0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde';
const pinsOf = (amount, cap) => Array.from({ length: 8 }, (_, i) => ((amount + 16 * cap) >> i) & 1);
const cli = (args, cwd = ROOT) => {
  try { return { code: 0, out: execFileSync(process.execPath, [join(ROOT, 'bin', 'tapemind.js'), ...args], { cwd, stdio: 'pipe' }).toString() }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
};
const builtins = () => builtinArenaCandidates(SPEC_SHA);
// A well-formed netlist for the wrong function (cap <= amount), from the real compiler.
const wrongBytes = () => compileConstruction('swapped', (g) => CONSTRUCTIONS['borrow-ripple']({ input: (i) => g.input((i + 4) % 8), not: g.not.bind(g), or: g.or.bind(g), nand: g.nand.bind(g) })).bytes;
// Same function and gate count as borrow-ripple, different bytes: swap the two operands of every NAND.
const swappedOperands = (hex) => { const b = hexToBytes(hex); for (let p = 0; p < b.length; p += 7) { const a = b.slice(p + 1, p + 4); b.set(b.slice(p + 4, p + 7), p + 1); b.set(a, p + 4); } return b; };
const rehash = async (c) => { c.candidateSha256 = await candidateFileHash(c); return c; };
const assertNoPass = (r) => {
  assert.equal(r.status, ARENA_STATUS.FAILED);
  assert.equal(r.comparison.outcome, OUTCOME.NOT_COMPARED);
  assert.equal(r.comparison.dominantCandidate, null);
  assert.deepEqual(r.comparison.paretoFront, []);
  assert.deepEqual(r.comparison.tiedCandidates, []);
  assert.deepEqual(r.comparison.candidates, []);
  for (const e of r.candidates) if (!e.passed) assert.equal(e.metrics, null);
  assert.equal(r.promoted, false); assert.equal(r.selected, null); assert.equal(r.tapedOut, false);
};

test('two distinct candidates for the same spec are evaluated and reported reproducibly', async () => {
  const [a, b] = await builtins();
  assert.notEqual(a.netlist.sha256, b.netlist.sha256, 'the candidates are distinct netlists');
  const r1 = await runArena(specText(), [a, b]);
  const r2 = await runArena(specText(), [structuredClone(b), structuredClone(a)]);
  assert.equal(arenaJson(r1), arenaJson(r2), 'same inputs in any order give a byte-identical report');
  assert.equal(renderArenaText(r1), renderArenaText(r2));
  assert.equal(r1.reportSha256, await arenaReportHash(r1));
  assert.equal(r1.format, ARENA_REPORT_FORMAT);
  assert.equal(r1.status, ARENA_STATUS.COMPLETE);
  assert.equal(r1.spec.sha256, SPEC_SHA);
  assert.deepEqual(r1.candidates.map((e) => e.id), ['borrow-ripple', 'mux-chain']);
  for (const e of r1.candidates) {
    assert.equal(e.status, CANDIDATE_STATUS.PASSED);
    assert.equal(e.declaredSpecSha256, SPEC_SHA);
    assert.match(e.candidateSha256, /^0x[0-9a-f]{64}$/);
    assert.match(e.netlistSha256, /^0x[0-9a-f]{64}$/);
    assert.equal(e.check.label, 'VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN');
  }
  assert.ok(!/T\d\d:\d\d|generatedAt|timestamp/i.test(arenaJson(r1)), 'no timestamps, so reruns are identical');
  // The shipped example and a fresh CLI run in a temp folder (relative paths) equal a fresh build.
  assert.equal(readFileSync(join(ROOT, 'examples', 'arena', 'arena-spend-cap.json'), 'utf8'), arenaJson(r1));
  assert.equal(readFileSync(join(ROOT, 'examples', 'arena', 'arena-spend-cap.txt'), 'utf8'), renderArenaText(r1));
  for (const c of [a, b]) assert.equal(readFileSync(join(ROOT, 'examples', 'arena', 'candidates', `${c.id}.json`), 'utf8'), JSON.stringify(c, null, 2) + '\n');
  const dir = mkdtempSync(join(tmpdir(), 'tapemind-arena-'));
  try {
    writeFileSync(join(dir, 'a.json'), JSON.stringify(a)); writeFileSync(join(dir, 'b.json'), JSON.stringify(b));
    const run = cli(['arena', '--spec', SPEC_FILE, 'a.json', 'b.json', '--out', 'out.json', '--text', 'out.txt'], dir);
    assert.equal(run.code, 0, run.out);
    assert.equal(readFileSync(join(dir, 'out.json'), 'utf8'), arenaJson(r1));
    assert.equal(readFileSync(join(dir, 'out.txt'), 'utf8'), renderArenaText(r1));
    assert.equal(cli(['arena', '--spec', SPEC_FILE, '--builtin'], dir).out, run.out, '--builtin gives the same report');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('exhaustive coverage is exactly 256/256, confirmed by an independent TAP-02 run of every passing netlist', async () => {
  const r = await runArena(specText(), await builtins());
  assert.equal(r.coverageRequired, '256/256 (every amount 0-15 x cap 0-15)');
  for (const e of r.candidates) {
    assert.equal(e.check.coverage, '256/256');
    assert.equal(e.check.exhaustive, true);
    for (const w of ['reference', 'tap02-simulator', 'declared-spec']) assert.ok(e.check.witnesses.includes(w), w);
    const c = (await builtins()).find((x) => x.id === e.id);
    const circuit = load(hexToBytes(c.netlist.hex), 8, 1);
    let n = 0;
    for (let amount = 0; amount < 16; amount++) for (let cap = 0; cap < 16; cap++) { assert.deepEqual(beat(circuit, [], pinsOf(amount, cap)).outputs, [amount <= cap ? 1 : 0]); n++; }
    assert.equal(n, 256);
  }
});

test('a wrong candidate, mismatched spec, malformed artifact, changed hash or incomplete check cannot pass or be promoted', async () => {
  const [good, other] = await builtins();
  // Wrong function with every hash consistent: concrete counterexamples, no pass.
  const wrong = await makeArenaCandidate({ id: 'wrong', specSha256: SPEC_SHA, netlistBytes: wrongBytes() });
  let r = await runArena(specText(), [good, wrong]);
  assertNoPass(r);
  const w = r.candidates.find((e) => e.id === 'wrong');
  assert.equal(w.passed, false); assert.equal(w.metrics, null);
  assert.equal(w.check.coverage, '256/256');
  assert.ok(w.check.mismatchCount > 0);
  for (const m of w.check.counterexamples) { assert.equal(m.expectedAllow, m.amount <= m.cap ? 1 : 0); assert.notEqual(m.actualAllow, m.expectedAllow); }
  // Mismatched spec: a candidate declared for another spec hash fails even with a correct netlist.
  const renamed = { ...JSON.parse(specText()), name: 'Spending cap (4-bit), renamed' };
  const otherSha = await specHash(normalizeSpec(renamed).spec);
  assert.notEqual(otherSha, SPEC_SHA);
  const forOther = await makeArenaCandidate({ id: 'for-other-spec', specSha256: otherSha, netlistBytes: hexToBytes(good.netlist.hex) });
  r = await runArena(specText(), [good, other, forOther]);
  assertNoPass(r);
  assert.match(r.candidates.find((e) => e.id === 'for-other-spec').reasons.join(' '), /spec mismatch/);
  // An unsupported Arena spec (amount < cap) fails the whole Arena before any candidate is run.
  const strict = { ...JSON.parse(specText()), definition: { type: 'compare', left: { lsb: 0, width: 4 }, op: '<', right: { lsb: 4, width: 4 } } };
  r = await runArena(strict, [good, other]);
  assertNoPass(r); assert.equal(r.spec, null); assert.deepEqual(r.candidates, []);
  for (const missing of [undefined, null, '']) assertNoPass(await runArena(missing, [good, other]));
  // Malformed candidates.
  const badOpcode = structuredClone(good); const ob = hexToBytes(badOpcode.netlist.hex); ob[0] = 0x01;
  badOpcode.id = 'bad-opcode'; badOpcode.netlist.hex = bytesToHex(ob); badOpcode.netlist.sha256 = sha(ob); await rehash(badOpcode);
  const badHex = structuredClone(good); badHex.id = 'bad-hex'; badHex.netlist.hex = '0xzz'; await rehash(badHex);
  const noNetlist = structuredClone(good); noNetlist.id = 'no-netlist'; delete noNetlist.netlist; await rehash(noNetlist);
  const claimsChain = structuredClone(good); claimsChain.id = 'claims-chain'; claimsChain.tapedOut = true; await rehash(claimsChain);
  for (const bad of [badOpcode, badHex, noNetlist, claimsChain, { format: 'tapemind-report/1' }, 'not an object', null, [1, 2]]) {
    r = await runArena(specText(), [good, other, bad]);
    assertNoPass(r);
    assert.equal(r.candidates.filter((e) => e.passed).length, 2, JSON.stringify(bad)?.slice(0, 60));
  }
  // A live verification report is never a candidate.
  const live = JSON.parse(readFileSync(join(ROOT, 'examples', 'live', 'live-bsc-3151.json'), 'utf8'));
  assertNoPass(await runArena(specText(), [good, live]));
  // Changed hashes: netlist changed but candidate hash not updated; candidate hash updated but netlist hash stale.
  const t1 = structuredClone(other); t1.netlist.hex = good.netlist.hex;
  assertNoPass(await runArena(specText(), [good, t1]));
  const t2 = structuredClone(other); t2.netlist.hex = good.netlist.hex; t2.netlist.gateCount = good.netlist.gateCount; t2.netlist.byteLength = good.netlist.byteLength; await rehash(t2);
  r = await runArena(specText(), [good, t2]);
  assertNoPass(r); assert.match(r.candidates.find((e) => e.id === 'mux-chain').reasons.join(' '), /netlist hash mismatch/);
  const t3 = structuredClone(other); t3.netlist.gateCount = 3; await rehash(t3);
  assertNoPass(await runArena(specText(), [good, t3]));
  // A local candidate artifact is accepted only when its own re-check passes; tampering fails it.
  const art = JSON.parse(readFileSync(join(ROOT, 'examples', 'candidates', 'spend-cap-candidate.json'), 'utf8'));
  assert.equal((await runArena(specText(), [art, other])).status, ARENA_STATUS.COMPLETE);
  const ta = structuredClone(art); ta.netlist.hex = other.netlist.hex; ta.netlist.sha256 = other.netlist.sha256; ta.netlist.gateCount = 30; ta.netlist.byteLength = 210; ta.netlist.counts.nand = 30;
  assertNoPass(await runArena(specText(), [ta, other]));
  // A wrong netlist inside an artifact whose every hash was recomputed still fails, with counterexamples.
  const tw = structuredClone(art); const wb = wrongBytes();
  tw.netlist.hex = bytesToHex(wb); tw.netlist.sha256 = sha(wb); tw.netlist.gateCount = wb.length / 7; tw.netlist.byteLength = wb.length; tw.netlist.counts.nand = wb.length / 7;
  tw.artifactSha256 = await artifactHash(tw);
  const rtw = await runArena(specText(), [tw, other]);
  assertNoPass(rtw);
  assert.ok(rtw.candidates.find((e) => e.id === 'local-candidate.borrow-ripple').check.mismatchCount > 0);
  const tb = structuredClone(art); tb.spec.document.name = 'renamed'; tb.artifactSha256 = await artifactHash(tb);
  assertNoPass(await runArena(specText(), [tb, other]));
  // Incomplete check: a checker that claims a pass on 255/256 pairs cannot get past the Arena.
  const partial = async (args) => { const x = await checkCandidate(args); return { ...x, coverage: { ...x.coverage, checked: 255, total: 256 } }; };
  r = await runArena(specText(), [good, other], { checkFn: partial });
  assertNoPass(r);
  for (const e of r.candidates) { assert.equal(e.passed, false); assert.equal(e.check.exhaustive, false); assert.equal(e.metrics, null); }
  const sampled = async (args) => { const x = await checkCandidate(args); return { ...x, coverage: { checked: 16, total: 16 } }; };
  assertNoPass(await runArena(specText(), [good, other], { checkFn: sampled }));
  // The Arena's own acceptance rule, case by case.
  const ok = await checkCandidate({ netlistBytes: hexToBytes(good.netlist.hex), spec: normalizeSpec(specText()).spec });
  assert.equal(arenaAccepts(ok, { specBound: true }).accepted, true);
  for (const bad of [{ passed: false }, { status: 'X' }, { label: 'X' }, { coverage: { checked: 255, total: 256 } }, { coverage: { checked: 257, total: 257 } }, { mismatches: [{}] }, { mismatchCount: 1 }, { errors: ['e'] }, { witnesses: ['reference', 'tap02-simulator'] }]) {
    assert.equal(arenaAccepts({ ...ok, ...bad }, { specBound: true }).accepted, false, JSON.stringify(bad));
  }
  assert.equal(arenaAccepts(ok, { specBound: false }).accepted, false);
  assert.equal(arenaAccepts(ok).accepted, false);
  // Fewer than two candidates, duplicate ids and an unreadable file via the CLI all fail closed.
  assertNoPass(await runArena(specText(), [good]));
  assertNoPass(await runArena(specText(), [good, structuredClone(good)]));
  const dir = mkdtempSync(join(tmpdir(), 'tapemind-arena-bad-'));
  try {
    writeFileSync(join(dir, 'a.json'), JSON.stringify(good)); writeFileSync(join(dir, 'broken.json'), '{ not json');
    writeFileSync(join(dir, 'wrong.json'), JSON.stringify(wrong));
    const b = cli(['arena', '--spec', SPEC_FILE, 'a.json', 'broken.json'], dir);
    assert.equal(b.code, 2); assert.match(b.out, /FAILED CLOSED/); assert.match(b.out, /could not be read as JSON/);
    const m = cli(['arena', '--spec', SPEC_FILE, 'a.json', 'wrong.json'], dir);
    assert.equal(m.code, 1); assert.match(m.out, /counterexample: amount=\d+ cap=\d+/);
    for (const out of [b.out, m.out]) assert.ok(!/DOMINATES_ALL_OTHERS|TRADE_OFF_NO_OVERALL_WINNER|Comparison: TIE|COMPARISON COMPLETE|on the Pareto front/.test(out));
    assert.equal(cli(['arena', 'a.json', 'wrong.json'], dir).code, 2, 'the spec must be supplied explicitly');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('cost metrics are reported only for fully passing candidates and labelled as local structural measurements', async () => {
  const [good, other] = await builtins();
  const r = await runArena(specText(), [good, other]);
  assert.deepEqual(r.candidates.map((e) => [e.id, e.metrics]), [
    ['borrow-ripple', { kind: 'local-structural', nandCount: 20, logicDepth: 8, netlistBytes: 140 }],
    ['mux-chain', { kind: 'local-structural', nandCount: 30, logicDepth: 11, netlistBytes: 210 }],
  ]);
  for (const e of r.candidates) assert.equal(e.metricsNote, METRICS_LABEL);
  assert.match(METRICS_LABEL, /^Local structural metrics/);
  assert.match(METRICS_LABEL, /NAND logic depth \(gate levels\)/);
  assert.match(METRICS_LABEL, /not latency, not timing, not gas, not tape-out cost and not financial savings/);
  assert.match(METRICS_LABEL, /7 x NAND count .* never compared or used to break a tie/);
  assert.equal(r.comparison.outcome, OUTCOME.DOMINATES);
  assert.equal(r.comparison.dominantCandidate, 'borrow-ripple');
  assert.match(r.comparison.note, /advisory only: it is not selected, approved or promoted/);
  assert.equal(r.selected, null); assert.equal(r.promoted, false);
  // Failed candidates never get metrics, and passing ones are not ranked while any candidate fails.
  const wrong = await makeArenaCandidate({ id: 'wrong', specSha256: SPEC_SHA, netlistBytes: wrongBytes() });
  const f = await runArena(specText(), [good, other, wrong]);
  const fw = f.candidates.find((e) => e.id === 'wrong');
  assert.equal(fw.metrics, null); assert.match(fw.metricsNote, /Not reported/);
  assert.deepEqual(f.comparison.paretoFront, []);
  assert.deepEqual(f.comparison.candidates, []);
  const text = renderArenaText(r) + arenaJson(r);
  assert.ok(!/\bgas (cost|used|saving)|\bsaves? \$|cheaper to deploy|latency of \d/i.test(text), 'no gas, money or latency claims');
});

test('ties are reported as ties: no automatic winner, selection or promotion', async () => {
  const [good] = await builtins();
  const twin = await makeArenaCandidate({ id: 'borrow-ripple-swapped', specSha256: SPEC_SHA, netlistBytes: swappedOperands(good.netlist.hex) });
  assert.notEqual(twin.netlist.sha256, good.netlist.sha256, 'distinct bytes');
  const r = await runArena(specText(), [good, twin]);
  assert.equal(r.status, ARENA_STATUS.COMPLETE);
  assert.equal(r.comparison.outcome, OUTCOME.TIE);
  assert.deepEqual(r.comparison.tiedCandidates, ['borrow-ripple', 'borrow-ripple-swapped']);
  assert.deepEqual(r.comparison.paretoFront, ['borrow-ripple', 'borrow-ripple-swapped']);
  assert.equal(r.comparison.dominantCandidate, null);
  assert.deepEqual(r.comparison.candidates.map((x) => [x.nandCount, x.logicDepth, x.paretoOptimal]), [[20, 8, true], [20, 8, true]]);
  assert.match(r.comparison.note, /No winner is chosen and nothing is promoted/);
  assert.equal(r.selected, null); assert.equal(r.promoted, false); assert.equal(r.rules.promotion, 'never automatic');
  // A three-way field with a tie on the Pareto front (mux-chain dominated) is still a tie, whatever the input order.
  const [, mux] = await builtins();
  const r3 = await runArena(specText(), [mux, twin, good]);
  assert.equal(r3.comparison.outcome, OUTCOME.TIE);
  assert.deepEqual(r3.comparison.candidates.find((x) => x.id === 'mux-chain').dominatedBy, ['borrow-ripple', 'borrow-ripple-swapped']);
  assert.equal(arenaJson(r3), arenaJson(await runArena(specText(), [good, mux, twin])));
  // The same netlist submitted twice under two ids is a tie and is flagged as identical.
  const copy = await makeArenaCandidate({ id: 'copy', specSha256: SPEC_SHA, netlistBytes: hexToBytes(good.netlist.hex) });
  const rc = await runArena(specText(), [good, copy]);
  assert.equal(rc.comparison.outcome, OUTCOME.TIE);
  assert.deepEqual(rc.identicalNetlists, [['borrow-ripple', 'copy']]);
});

test('the Arena performs no network access and cannot sign, send transactions or tape out', async () => {
  const src = readFileSync(join(ROOT, 'src', 'arena', 'arena.js'), 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|rpc\.js|adapter\.js|session\.js|mocknode\.js|networks\.js|watcher\.js|verify\.js|from 'node:|import\('node:/.test(src));
  const imports = (src.match(/^import .* from '([^']+)';$/gm) ?? []).map((l) => l.match(/'([^']+)'/)[1]).sort();
  assert.deepEqual(imports, ['../candidate/artifact.js', '../candidate/check.js', '../candidate/compiler.js', '../candidate/policy.js', '../core/hex.js', '../core/spec.js', './depth.js']);
  const banned = /eth_send|eth_sign|personal_sign|signTransaction|privateKey|mnemonic|window\.ethereum|eth_requestAccounts|sendTransaction|tapeOut\(|deploy\(/i;
  assert.ok(!banned.test(src));
  for (const name of Object.keys(arenaModule)) assert.ok(!/sign|send|deploy|tapeout|promote|execute|release|wallet/i.test(name), name);
  // At run time: any network attempt would throw and be counted.
  const saved = { fetch: globalThis.fetch, WebSocket: globalThis.WebSocket };
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('network is forbidden in the Arena'); };
  globalThis.WebSocket = function () { calls++; throw new Error('network is forbidden in the Arena'); };
  try {
    const r = await runArena(specText(), await builtins());
    assert.equal(r.status, ARENA_STATUS.COMPLETE);
    assert.equal(calls, 0);
    assert.equal(r.networkAccess, 'none'); assert.equal(r.onChain, false); assert.equal(r.tapedOut, false); assert.equal(r.advisoryOnly, true);
    assert.equal(r.stage, ARENA_STAGE); assert.equal(ARENA_STAGE, 'LOCAL ONLY — NOT TAPED OUT');
    const text = renderArenaText(r);
    assert.match(text, /LOCAL ONLY — NOT TAPED OUT/);
    for (const s of ['does not prove that the specification is appropriate', 'does not protect a wallet', 'does not establish on-chain behaviour', 'does not make any candidate fit for real-world use']) assert.ok(text.includes(s), s);
    for (const k of ['chain', 'subject', 'circuit', 'mode', 'result', 'processor', 'block']) assert.ok(!(k in r), k);
  } finally { globalThis.fetch = saved.fetch; globalThis.WebSocket = saved.WebSocket; }
  // Live verify/watch code never imports the Arena; the CLI loads it only inside the arena command.
  const importsArena = /(from\s*|import\s*\(\s*)['"][^'"]*arena\//;
  for (const f of ['verify.js', 'watcher.js', 'report.js', 'rpc.js', 'adapter.js', 'session.js', 'readiness.js', 'networks.js', 'mocknode.js', 'spec.js', 'tap02.js']) assert.ok(!importsArena.test(readFileSync(join(ROOT, 'src', 'core', f), 'utf8')), f);
  for (const f of ['policy.js', 'compiler.js', 'check.js', 'artifact.js']) assert.ok(!importsArena.test(readFileSync(join(ROOT, 'src', 'candidate', f), 'utf8')), f);
  assert.ok(!/^import .*arena/m.test(readFileSync(join(ROOT, 'bin', 'tapemind.js'), 'utf8')));
});

test('Arena paths stay Windows-safe and reports carry no file paths', async () => {
  for (const f of [join(ROOT, 'scripts', 'arena-examples.js'), join(ROOT, 'test', 'arena.test.js')]) {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/import\.meta\.url\)\s*\.pathname/.test(s), f);
    assert.match(s, /fileURLToPath\(import\.meta\.url\)/, f);
  }
  const json = readFileSync(join(ROOT, 'examples', 'arena', 'arena-spend-cap.json'), 'utf8');
  assert.ok(!/[A-Za-z]:\\\\|\/home\/|\/tmp\/|\/Users\/|examples[\\/]arena/.test(json), 'no machine-specific paths in the report');
});
