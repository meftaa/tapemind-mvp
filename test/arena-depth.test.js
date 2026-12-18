// NAND logic depth (src/arena/depth.js) and the Arena's two-dimensional Pareto comparison.
// LOCAL ONLY — NOT TAPED OUT. Depths below are hand-checked; an independent depth implementation
// (recursive, from the outputs back) is used to cross-check the code under test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, IllFormedError } from '../src/core/tap02.js';
import { hexToBytes } from '../src/core/hex.js';
import { CONSTRUCTIONS, compileConstruction, ONE } from '../src/candidate/compiler.js';
import { checkCandidate } from '../src/candidate/check.js';
import * as depthModule from '../src/arena/depth.js';
import { nandLogicDepth, logicDepthOfNetlist, measureNetlist, LOGIC_DEPTH_LABEL } from '../src/arena/depth.js';
import {
  runArena, arenaJson, renderArenaText, builtinArenaCandidates, makeArenaCandidate, candidateFileHash, arenaReportHash, dominates,
  ARENA_STATUS, ARENA_REPORT_FORMAT, ARENA_VERSION, COMPARISON_SEMANTICS, OUTCOME, CANDIDATE_STATUS,
} from '../src/arena/arena.js';
import { recheckArenaReport, RECHECK_STATUS } from '../src/arena/recheck.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const specText = () => readFileSync(join(ROOT, 'examples', 'specs', 'spend-cap.json'), 'utf8');
const SPEC_SHA = '0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde';

// Our own TAP-02 NAND record packing: opcode 0x00, then two u24 big-endian signal numbers.
const rec = (a, b) => [0x00, (a >> 16) & 255, (a >> 8) & 255, a & 255, (b >> 16) & 255, (b >> 8) & 255, b & 255];
const net = (...gates) => Uint8Array.from(gates.flatMap(([a, b]) => rec(a, b)));
const gatesOf = (bytes) => { const g = []; for (let p = 0; p < bytes.length; p += 7) g.push([(bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3], (bytes[p + 4] << 16) | (bytes[p + 5] << 8) | bytes[p + 6]]); return g; };

// Independent depth: recursive from each output, memoised. Signals below 2 + nIn are depth 0.
function referenceDepth(bytes, nIn, nOut) {
  const gates = gatesOf(bytes);
  const base = 2 + nIn;
  const memo = new Map();
  const d = (s) => {
    if (s < base) return 0;
    if (!memo.has(s)) { const [a, b] = gates[s - base]; memo.set(s, 1 + Math.max(d(a), d(b))); }
    return memo.get(s);
  };
  const last = base + gates.length;
  let max = 0;
  for (let s = last - nOut; s < last; s++) max = Math.max(max, d(s));
  return max;
}

// Circuits for the 4-bit amount <= cap policy (pins 0-3 amount, 4-7 cap, LSB first).
const A = [0, 1, 2, 3]; const C = [4, 5, 6, 7];
// Carry-select: the carry into bit 2 is computed alongside both possible carries out of bits 2-3.
// 22 NAND, depth 6: shallower than borrow-ripple (20 NAND, depth 8) but larger.
const carrySelect = (g) => {
  const a = A.map((i) => g.input(i)); const c = C.map((i) => g.input(i));
  const P = [0, 1, 2, 3].map((i) => g.nand(g.not(c[i]), a[i])); // cap_i OR NOT amount_i
  const nG = (i) => g.nand(c[i], g.not(a[i]));                    // NOT(cap_i AND NOT amount_i)
  const c2 = g.nand(nG(1), g.nand(P[1], P[0]));                   // carry into bit 2 (carry-in is 1)
  const H1 = g.nand(nG(3), g.nand(P[3], P[2]));                   // carry out if c2 = 1
  const nH0 = g.nand(P[3], g.nand(nG(3), nG(2)));                 // NOT(carry out if c2 = 0)
  return g.nand(nH0, g.nand(c2, H1));
};
const carrySelectBytes = () => compileConstruction('carry-select', carrySelect).bytes;
// borrow-ripple with its output inverted twice (22 NAND, depth 10): same function, deeper.
const paddedRippleBytes = () => compileConstruction('padded-ripple', (g) => g.raw(ONE, g.raw(ONE, CONSTRUCTIONS['borrow-ripple'](g)))).bytes;
// borrow-ripple with k dead gates placed first (reach no output): NAND count +k, depth unchanged.
const withDeadGatesFirst = (bytes, k) => {
  const base = 10;
  const shift = (s) => (s >= base ? s + k : s);
  return net(...Array.from({ length: k }, () => [2, 3]), ...gatesOf(bytes).map(([a, b]) => [shift(a), shift(b)]));
};
const swapOperands = (bytes) => net(...gatesOf(bytes).map(([a, b]) => [b, a]));
const cand = (id, netlistBytes) => makeArenaCandidate({ id, specSha256: SPEC_SHA, netlistBytes });
const metricsOf = (r) => Object.fromEntries(r.candidates.map((e) => [e.id, e.metrics && [e.metrics.nandCount, e.metrics.logicDepth]]));

test('hand-checked netlists have the expected NAND logic depth', () => {
  const cases = [
    // [description, bytes, nIn, nOut, expected depth]
    ['one NAND of two inputs', net([2, 3]), 2, 1, 1],
    ['NOT of an input: NAND(x, 1)', net([1, 2]), 1, 1, 1],
    ['a NAND of the two constants is still one level', net([0, 1]), 0, 1, 1],
    ['AND = NOT(NAND): two levels', net([2, 3], [4, 1]), 2, 1, 2],
    ['chain of three, each gate reading the previous one', net([2, 3], [5, 4], [6, 2]), 3, 1, 3],
    ['balanced tree over four inputs: 3 gates, 2 levels', net([2, 3], [4, 5], [6, 7]), 4, 1, 2],
    ['unbalanced: one deep branch decides', net([2, 3], [4, 1], [5, 1], [2, 6]), 2, 1, 4],
    ['a deeper gate that reaches no output does not count', net([2, 3], [4, 1], [5, 1], [2, 3]), 2, 1, 1],
    ['two outputs: the deeper one is the circuit depth', net([2, 3], [4, 1], [5, 1], [2, 3]), 2, 2, 3],
    ['shared sub-expression counts once per path, not per use', net([2, 3], [4, 4], [4, 5]), 2, 1, 3],
    ['an output may read an input directly beside a deep gate', net([2, 3], [4, 4], [5, 5], [6, 2]), 2, 1, 4],
  ];
  for (const [what, bytes, nIn, nOut, want] of cases) {
    assert.equal(logicDepthOfNetlist(bytes, nIn, nOut), want, what);
    assert.equal(nandLogicDepth(load(bytes, nIn, nOut)), want, what);
    assert.equal(referenceDepth(bytes, nIn, nOut), want, `${what} (independent implementation)`);
    assert.deepEqual(measureNetlist(bytes, nIn, nOut), { nandCount: bytes.length / 7, logicDepth: want }, what);
  }
  assert.equal(LOGIC_DEPTH_LABEL, 'NAND logic depth (gate levels)');
  // Not NAND-only combinational, or not well-formed: no depth (throws; the Arena turns that into a fail).
  assert.throws(() => logicDepthOfNetlist(net([2, 5]), 2, 1), IllFormedError, 'forward reference');
  assert.throws(() => logicDepthOfNetlist(new Uint8Array(0), 1, 1), IllFormedError, 'no gates: TAP-02 outputs must be gate signals');
  assert.throws(() => logicDepthOfNetlist(Uint8Array.from([0x01, 0, 0, 2]), 1, 1), /NAND-only combinational/, 'a LATCH');
  assert.throws(() => nandLogicDepth({ nIn: 1, nOut: 1, nSignals: 4, nState: 0, elements: [{ op: 0x02, ins: [2], nOut: 1, firstOut: 3 }] }), /NAND-only/, 'a REF');
  assert.throws(() => nandLogicDepth(null), TypeError);
  assert.throws(() => nandLogicDepth({ nIn: 2, nOut: 1, nSignals: 5, nState: 0, elements: [{ op: 0, ins: [2, 4], nOut: 1, firstOut: 4 }] }), /not yet available/);
});

test('depth of the real constructions, cross-checked independently, and on many generated netlists', () => {
  const known = [
    ['borrow-ripple', compileConstruction('borrow-ripple').bytes, 20, 8],
    ['mux-chain', compileConstruction('mux-chain').bytes, 30, 11],
    ['carry-select', carrySelectBytes(), 22, 6],
    ['padded borrow-ripple', paddedRippleBytes(), 22, 10],
    ['borrow-ripple + 2 dead gates first', withDeadGatesFirst(compileConstruction('borrow-ripple').bytes, 2), 22, 8],
  ];
  for (const [what, bytes, nand, depth] of known) {
    assert.deepEqual(measureNetlist(bytes, 8, 1), { nandCount: nand, logicDepth: depth }, what);
    assert.equal(referenceDepth(bytes, 8, 1), depth, what);
  }
  // Deterministic pseudo-random NAND netlists (no Math.random): both implementations agree.
  let seed = 12345;
  const next = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let t = 0; t < 200; t++) {
    const nIn = 1 + next(8); const nOut = 1 + next(3); const n = nOut + next(40);
    const gates = Array.from({ length: n }, (_, k) => [next(2 + nIn + k), next(2 + nIn + k)]);
    const bytes = net(...gates);
    assert.equal(logicDepthOfNetlist(bytes, nIn, nOut), referenceDepth(bytes, nIn, nOut), `random netlist ${t}`);
  }
});

test('the Arena computes depth itself from the validated netlist and ignores any depth a candidate declares', async () => {
  const r = await runArena(specText(), await builtinArenaCandidates(SPEC_SHA));
  assert.equal(r.format, ARENA_REPORT_FORMAT); assert.equal(ARENA_REPORT_FORMAT, 'tapemind-arena-report/2');
  assert.equal(r.arena.version, ARENA_VERSION); assert.equal(ARENA_VERSION, '0.2.0');
  assert.equal(r.comparisonSemantics, COMPARISON_SEMANTICS); assert.equal(COMPARISON_SEMANTICS, 'tapemind-arena-comparison/2');
  assert.deepEqual(metricsOf(r), { 'borrow-ripple': [20, 8], 'mux-chain': [30, 11] });
  for (const e of r.candidates) assert.equal(e.metrics.netlistBytes, 7 * e.metrics.nandCount, 'bytes are exactly 7 x NAND');
  // A candidate file that declares a false depth (and false metrics), with its own hash recomputed.
  const liar = await cand('carry-select', carrySelectBytes());
  liar.netlist.logicDepth = 1; liar.metrics = { nandCount: 1, logicDepth: 1 }; liar.candidateSha256 = await candidateFileHash(liar);
  const r2 = await runArena(specText(), [await cand('borrow-ripple', compileConstruction('borrow-ripple').bytes), liar]);
  assert.equal(r2.status, ARENA_STATUS.COMPLETE);
  assert.deepEqual(metricsOf(r2), { 'borrow-ripple': [20, 8], 'carry-select': [22, 6] });
  // A checker that misreports the NAND count is caught by the Arena's own decode (fails closed).
  const art = JSON.parse(readFileSync(join(ROOT, 'examples', 'candidates', 'spend-cap-candidate.json'), 'utf8'));
  const miscount = async (args) => ({ ...(await checkCandidate(args)), gateCount: 19 });
  const r3 = await runArena(specText(), [art, await cand('mux-chain', compileConstruction('mux-chain').bytes)], { checkFn: miscount });
  assert.equal(r3.status, ARENA_STATUS.FAILED);
  const e3 = r3.candidates.find((e) => e.id === 'local-candidate.borrow-ripple');
  assert.equal(e3.passed, false); assert.equal(e3.metrics, null);
  assert.match(e3.reasons.join(' '), /NAND count mismatch: checker reported 19, Arena decoded 20/);
});

test('equal NAND count but different depth: the shallower candidate dominates; byte size never decides', async () => {
  const cs = await cand('carry-select', carrySelectBytes());
  const padded = await cand('padded-ripple', paddedRippleBytes());
  const dead = await cand('ripple-dead-gates', withDeadGatesFirst(compileConstruction('borrow-ripple').bytes, 2));
  const r = await runArena(specText(), [padded, cs]);
  assert.equal(r.status, ARENA_STATUS.COMPLETE);
  assert.deepEqual(metricsOf(r), { 'carry-select': [22, 6], 'padded-ripple': [22, 10] });
  assert.deepEqual(r.candidates.map((e) => e.metrics.netlistBytes), [154, 154], 'same byte size, so bytes cannot separate them');
  assert.equal(r.comparison.outcome, OUTCOME.DOMINATES);
  assert.equal(r.comparison.dominantCandidate, 'carry-select');
  assert.deepEqual(r.comparison.paretoFront, ['carry-select']);
  assert.deepEqual(r.comparison.lowestNandCount, { value: 22, candidates: ['carry-select', 'padded-ripple'] });
  assert.deepEqual(r.comparison.lowestLogicDepth, { value: 6, candidates: ['carry-select'] });
  assert.deepEqual(r.comparison.candidates.find((x) => x.id === 'padded-ripple').dominatedBy, ['carry-select']);
  // Three 22-NAND candidates at depths 6, 8 and 10: only depth separates them.
  const r3 = await runArena(specText(), [dead, padded, cs]);
  assert.equal(r3.comparison.outcome, OUTCOME.DOMINATES);
  assert.deepEqual(r3.comparison.candidates.map((x) => [x.id, x.logicDepth, x.dominatedBy]), [
    ['carry-select', 6, []],
    ['padded-ripple', 10, ['carry-select', 'ripple-dead-gates']],
    ['ripple-dead-gates', 8, ['carry-select']],
  ]);
  // The dominance relation itself.
  const m = (nandCount, logicDepth) => ({ metrics: { nandCount, logicDepth } });
  assert.equal(dominates(m(20, 8), m(30, 11)), true);
  assert.equal(dominates(m(22, 6), m(22, 10)), true);
  assert.equal(dominates(m(20, 8), m(20, 9)), true);
  assert.equal(dominates(m(20, 8), m(20, 8)), false, 'equal is not dominance');
  assert.equal(dominates(m(20, 8), m(22, 6)), false, 'a trade-off is not dominance');
  assert.equal(dominates(m(22, 6), m(20, 8)), false);
});

test('dominance across different NAND counts: borrow-ripple dominates mux-chain', async () => {
  const r = await runArena(specText(), await builtinArenaCandidates(SPEC_SHA));
  assert.equal(r.comparison.outcome, OUTCOME.DOMINATES);
  assert.equal(r.comparison.dominantCandidate, 'borrow-ripple');
  assert.deepEqual(r.comparison.dimensions, ['nandCount', 'logicDepth']);
  assert.equal(r.comparison.semantics, COMPARISON_SEMANTICS);
  assert.deepEqual(r.comparison.candidates, [
    { id: 'borrow-ripple', nandCount: 20, logicDepth: 8, dominatedBy: [], paretoOptimal: true },
    { id: 'mux-chain', nandCount: 30, logicDepth: 11, dominatedBy: ['borrow-ripple'], paretoOptimal: false },
  ]);
  assert.match(r.comparison.note, /not selected, approved or promoted/);
  assert.equal(r.selected, null); assert.equal(r.promoted, false);
});

test('ties: equal NAND count and equal depth with nothing better is a tie, not a winner', async () => {
  const cs = await cand('carry-select', carrySelectBytes());
  const twin = await cand('carry-select-swapped', swapOperands(carrySelectBytes()));
  assert.notEqual(cs.netlist.sha256, twin.netlist.sha256);
  const r = await runArena(specText(), [cs, twin, await cand('padded-ripple', paddedRippleBytes())]);
  assert.equal(r.comparison.outcome, OUTCOME.TIE);
  assert.deepEqual(r.comparison.tiedCandidates, ['carry-select', 'carry-select-swapped']);
  assert.equal(r.comparison.dominantCandidate, null);
  assert.match(r.comparison.note, /No winner is chosen and nothing is promoted/);
  assert.deepEqual(r.comparison.candidates.find((x) => x.id === 'padded-ripple').dominatedBy, ['carry-select', 'carry-select-swapped']);
  assert.equal(r.selected, null); assert.equal(r.promoted, false);
});

test('trade-offs: fewer NAND vs lower depth gives no overall winner and no weighted score', async () => {
  const br = await cand('borrow-ripple', compileConstruction('borrow-ripple').bytes);
  const cs = await cand('carry-select', carrySelectBytes());
  const mux = await cand('mux-chain', compileConstruction('mux-chain').bytes);
  const r = await runArena(specText(), [cs, br]);
  assert.equal(r.status, ARENA_STATUS.COMPLETE);
  assert.equal(r.comparison.outcome, OUTCOME.TRADE_OFF);
  assert.equal(r.comparison.dominantCandidate, null);
  assert.deepEqual(r.comparison.tiedCandidates, []);
  assert.deepEqual(r.comparison.paretoFront, ['borrow-ripple', 'carry-select'], 'sorted by NAND count, then depth');
  assert.deepEqual(r.comparison.lowestNandCount, { value: 20, candidates: ['borrow-ripple'] });
  assert.deepEqual(r.comparison.lowestLogicDepth, { value: 6, candidates: ['carry-select'] });
  for (const x of r.comparison.candidates) { assert.equal(x.paretoOptimal, true); assert.deepEqual(x.dominatedBy, []); }
  assert.match(r.comparison.note, /No overall winner/);
  assert.match(r.comparison.note, /human decision\. No weighted score is computed, nothing is selected and nothing is promoted/);
  assert.equal(r.selected, null); assert.equal(r.promoted, false);
  const json = arenaJson(r);
  assert.ok(!/"(score|weight|weightedScore|winner|rank|ranking|lowestCostCandidate)"/.test(json), 'no score, weight, winner or ranking field');
  const text = renderArenaText(r);
  assert.match(text, /Comparison: TRADE_OFF_NO_OVERALL_WINNER/);
  assert.equal((text.match(/on the Pareto front/g) ?? []).length, 2);
  // A third, dominated candidate does not change the trade-off; a tie inside the front does not either.
  const r3 = await runArena(specText(), [mux, cs, br]);
  assert.equal(r3.comparison.outcome, OUTCOME.TRADE_OFF);
  assert.deepEqual(r3.comparison.candidates.find((x) => x.id === 'mux-chain').dominatedBy, ['borrow-ripple', 'carry-select']);
  const twin = await cand('borrow-ripple-swapped', swapOperands(compileConstruction('borrow-ripple').bytes));
  const r4 = await runArena(specText(), [br, twin, cs]);
  assert.equal(r4.comparison.outcome, OUTCOME.TRADE_OFF);
  assert.deepEqual(r4.comparison.paretoFront, ['borrow-ripple', 'borrow-ripple-swapped', 'carry-select']);
  assert.deepEqual(r4.comparison.tiedCandidates, []);
});

test('failed, malformed or incompletely checked candidates get no metrics, and nothing is compared', async () => {
  const br = await cand('borrow-ripple', compileConstruction('borrow-ripple').bytes);
  const cs = await cand('carry-select', carrySelectBytes());
  const wrongBytes = compileConstruction('swapped', (g) => CONSTRUCTIONS['borrow-ripple']({ input: (i) => g.input((i + 4) % 8), not: g.not.bind(g), or: g.or.bind(g), nand: g.nand.bind(g) })).bytes;
  const wrong = await cand('wrong', wrongBytes);
  const badHex = structuredClone(cs); badHex.id = 'bad-hex'; badHex.netlist.hex = '0xzz'; badHex.candidateSha256 = await candidateFileHash(badHex);
  const forward = await cand('forward-ref', net([2, 99], [10, 10]));
  const latch = structuredClone(cs); latch.id = 'latch'; latch.netlist.hex = '0x01000002'; latch.candidateSha256 = await candidateFileHash(latch);
  const assertNoMetrics = (r) => {
    assert.equal(r.status, ARENA_STATUS.FAILED);
    assert.equal(r.comparison.outcome, OUTCOME.NOT_COMPARED);
    assert.deepEqual(r.comparison.candidates, []); assert.deepEqual(r.comparison.paretoFront, []);
    assert.equal(r.comparison.lowestNandCount, null); assert.equal(r.comparison.lowestLogicDepth, null);
    for (const e of r.candidates.filter((x) => !x.passed)) {
      assert.equal(e.status, CANDIDATE_STATUS.FAILED);
      assert.equal(e.metrics, null, e.id);
      assert.ok(!JSON.stringify(e).includes('"logicDepth":'), `${e.id} carries no depth`);
    }
  };
  for (const bad of [wrong, badHex, forward, latch, { format: 'tapemind-report/1' }, null]) assertNoMetrics(await runArena(specText(), [br, cs, bad]));
  // Incomplete check: a checker that claims a pass on 255/256 pairs. Every candidate fails and none gets a depth.
  const partial = async (args) => { const x = await checkCandidate(args); return { ...x, coverage: { ...x.coverage, checked: 255 } }; };
  const p = await runArena(specText(), [br, cs], { checkFn: partial });
  assertNoMetrics(p);
  assert.equal(p.candidates.filter((e) => e.passed).length, 0);
  assert.ok(!arenaJson(p).includes('"logicDepth":'), 'no depth value anywhere in the report');
});

test('reports are deterministic, and the re-check reproduces them and catches altered depth or Pareto fields', async () => {
  const br = await cand('borrow-ripple', compileConstruction('borrow-ripple').bytes);
  const cs = await cand('carry-select', carrySelectBytes());
  const mux = await cand('mux-chain', compileConstruction('mux-chain').bytes);
  const r = await runArena(specText(), [mux, cs, br]);
  for (const order of [[br, cs, mux], [cs, br, mux], [mux, br, cs]]) assert.equal(arenaJson(await runArena(specText(), order.map((x) => structuredClone(x)))), arenaJson(r));
  assert.equal(renderArenaText(r), renderArenaText(await runArena(specText(), [br, mux, cs])));
  const ok = await recheckArenaReport(arenaJson(r), specText(), [br, cs, mux]);
  assert.equal(ok.status, RECHECK_STATUS.REPRODUCED);
  const forge = async (edit) => { const x = structuredClone(r); edit(x); x.reportSha256 = await arenaReportHash(x); return x; };
  const edits = [
    [(x) => { x.candidates[1].metrics.logicDepth = 5; }, 'candidates[1].metrics.logicDepth'],
    [(x) => { x.comparison.outcome = OUTCOME.DOMINATES; x.comparison.dominantCandidate = 'carry-select'; }, 'comparison.outcome'],
    [(x) => { x.comparison.paretoFront = ['carry-select']; }, 'comparison.paretoFront[0]'],
    [(x) => { x.comparison.candidates[0].paretoOptimal = false; }, 'comparison.candidates[0].paretoOptimal'],
    [(x) => { x.comparison.lowestLogicDepth.value = 4; }, 'comparison.lowestLogicDepth.value'],
    [(x) => { x.comparison.semantics = 'tapemind-arena-comparison/1'; }, 'comparison.semantics'],
    [(x) => { x.rules.comparison = 'weighted score 0.5/0.5'; }, 'rules.comparison'],
  ];
  for (const [edit, path] of edits) {
    const res = await recheckArenaReport(await forge(edit), specText(), [br, cs, mux]);
    assert.equal(res.status, RECHECK_STATUS.FAILED, path);
    assert.equal(res.saved.selfHashValid, true, path);
    assert.ok(res.differences.some((d) => d.path === path), `${path}: ${res.differences.map((d) => d.path).join(', ')}`);
  }
});

test('the depth code is offline and side-effect free', async () => {
  const src = readFileSync(join(ROOT, 'src', 'arena', 'depth.js'), 'utf8');
  const imports = (src.match(/^import .* from '([^']+)';$/gm) ?? []).map((l) => l.match(/'([^']+)'/)[1]);
  assert.deepEqual(imports, ['../core/tap02.js']);
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|from 'node:|import\('node:|eth_|privateKey|mnemonic|sendTransaction|tapeOut\(|deploy\(/.test(src));
  for (const name of Object.keys(depthModule)) assert.ok(!/sign|send|deploy|tapeout|promote|execute|release|wallet/i.test(name), name);
  const saved = { fetch: globalThis.fetch, WebSocket: globalThis.WebSocket };
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('network is forbidden'); };
  globalThis.WebSocket = function () { calls++; throw new Error('network is forbidden'); };
  try {
    const r = await runArena(specText(), [await cand('borrow-ripple', compileConstruction('borrow-ripple').bytes), await cand('carry-select', carrySelectBytes())]);
    assert.equal(r.comparison.outcome, OUTCOME.TRADE_OFF);
    assert.equal(calls, 0);
    assert.equal(r.networkAccess, 'none'); assert.equal(r.tapedOut, false); assert.equal(r.onChain, false);
  } finally { globalThis.fetch = saved.fetch; globalThis.WebSocket = saved.WebSocket; }
  // The labels keep depth a structural count, never a speed, gas or cost claim.
  const r = await runArena(specText(), await builtinArenaCandidates(SPEC_SHA));
  assert.ok(r.limitations.some((s) => /Nothing in this project shows that it predicts execution time, timing, gas or cost on TapeOut/.test(s)));
  assert.match(r.rules.netlistBytes, /not compared and never breaks a tie/);
  assert.ok(!/\bfaster\b(?! or cheaper)|\bgas (cost|used|saving)|\bsaves? \$|lower latency|cheaper to deploy/i.test(renderArenaText(r) + arenaJson(r)), 'no speed, gas or money claims');
  // Windows-safe paths in this test file.
  const self = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.ok(!/import\.meta\.url\)\s*\.pathname/.test(self));
  assert.ok(hexToBytes('0x00').length === 1);
});
