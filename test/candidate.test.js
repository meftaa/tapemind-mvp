// Local candidate generator (src/candidate): compile the 4-bit amount <= cap policy to a NAND-only
// TAP-02 netlist and check it locally on all 256 inputs. These tests use their own packing and
// their own reference (a <= c on plain integers) wherever possible, so they do not just repeat
// the code under test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, beat, decode, pack, unpackOutputStrict, NAND } from '../src/core/tap02.js';
import { hexToBytes, bytesToHex, InputError } from '../src/core/hex.js';
import { REPORT_FORMAT } from '../src/core/report.js';
import { readinessChecklist } from '../src/core/readiness.js';
import { POLICY, referenceAllow, encodeInputs, decodeInputs, allPairs, assertInDomain } from '../src/candidate/policy.js';
import { COMPILER, CONSTRUCTIONS, compileConstruction, encodeNandRecords, evalIr, pruneDeadGates } from '../src/candidate/compiler.js';
import { checkCandidate, decideStatus, nandOnlyScan, CHECK_STATUS, PASS_LABEL, FAIL_LABEL } from '../src/candidate/check.js';
import { buildCandidate, candidateJson, recheckArtifact, renderCandidateText, artifactHash, CANDIDATE_FORMAT, STAGE_LABEL } from '../src/candidate/artifact.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_FILE = join(ROOT, 'examples', 'specs', 'spend-cap.json');
const specText = () => readFileSync(SPEC_FILE, 'utf8');
const sha = (b) => '0x' + createHash('sha256').update(b).digest('hex');
// The test's own packing: input byte = amount + 16 * cap, bit i = pin i.
const pinsOf = (amount, cap) => Array.from({ length: 8 }, (_, i) => ((amount + 16 * cap) >> i) & 1);
const simulate = (hex, amount, cap) => beat(load(hexToBytes(hex), 8, 1), [], pinsOf(amount, cap)).outputs;
const cli = (args) => {
  try { return { code: 0, out: execFileSync(process.execPath, ['bin/tapemind.js', ...args], { cwd: ROOT, stdio: 'pipe' }).toString() }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
};

// Pinned values for compiler 0.1.0 and examples/specs/spend-cap.json (see README).
const PINNED = {
  specSha256: '0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde',
  netlistSha256: '0x20c7a1919175dcc2d08c559fb09a549a272e0213b52a5955f85d36ccb40f4723',
  gateCount: 20,
};

let cached;
const built = async () => (cached ??= await buildCandidate(specText()));

test('spend-cap example spec is exactly the requested policy (reused unchanged)', () => {
  const s = JSON.parse(specText());
  assert.deepEqual(s.inputs, ['amount0', 'amount1', 'amount2', 'amount3', 'cap0', 'cap1', 'cap2', 'cap3']);
  assert.deepEqual(s.outputs, ['allow']);
  assert.deepEqual(s.definition, { type: 'compare', left: { lsb: 0, width: 4 }, op: '<=', right: { lsb: 4, width: 4 } });
  assert.deepEqual(s, JSON.parse(JSON.stringify(EXAMPLE_SPECS['spend-cap'])));
  assert.equal(sha(readFileSync(SPEC_FILE)), '0xd8e4092687ba8192116ba98e15e90edda9c6e8058a13352b7a9f177081e090da', 'spec file bytes unchanged');
});

test('all 256 amount/cap pairs: candidate passes, and an independent TAP-02 run of its bytes equals a <= c', async () => {
  const a = await built();
  assert.equal(a.check.status, CHECK_STATUS.PASSED);
  assert.equal(a.check.label, PASS_LABEL);
  assert.deepEqual([a.check.coverage.checked, a.check.coverage.total], [256, 256]);
  let n = 0;
  for (let amount = 0; amount < 16; amount++) for (let cap = 0; cap < 16; cap++) {
    assert.deepEqual(simulate(a.netlist.hex, amount, cap), [amount <= cap ? 1 : 0], `amount=${amount} cap=${cap}`);
    n++;
  }
  assert.equal(n, 256);
  for (const w of ['reference', 'tap02-simulator', 'compiler-ir', 'declared-spec']) assert.ok(a.check.witnesses.includes(w), w);
});

test('boundary cases: equal, 0/0, 15/15, amount > cap, amount < cap', async () => {
  const { netlist } = await built();
  const cases = [[0, 0, 1], [15, 15, 1], [7, 7, 1], [1, 1, 1], [8, 8, 1], [1, 0, 0], [15, 0, 0], [15, 14, 0], [8, 7, 0], [9, 8, 0], [0, 15, 1], [0, 1, 1], [7, 8, 1], [14, 15, 1]];
  for (const [amount, cap, want] of cases) {
    assert.equal(referenceAllow(amount, cap), want);
    assert.deepEqual(simulate(netlist.hex, amount, cap), [want], `amount=${amount} cap=${cap}`);
  }
});

test('bit packing is LSB first: pins 0-3 amount, pins 4-7 cap', () => {
  assert.deepEqual(encodeInputs(1, 0), [1, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(encodeInputs(8, 0), [0, 0, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual(encodeInputs(0, 1), [0, 0, 0, 0, 1, 0, 0, 0]);
  assert.deepEqual(encodeInputs(0, 8), [0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(encodeInputs(5, 10), [1, 0, 1, 0, 0, 1, 0, 1]);
  for (const { amount, cap } of allPairs()) {
    const p = encodeInputs(amount, cap);
    assert.deepEqual(p, pinsOf(amount, cap));
    assert.equal(pack(p)[0], amount + 16 * cap);
    assert.deepEqual(decodeInputs(p), { amount, cap });
  }
  assert.equal(allPairs().length, 256);
  assert.equal(new Set(allPairs().map((x) => `${x.amount},${x.cap}`)).size, 256);
});

test('values outside 0-15 are rejected before any evaluation', () => {
  for (const [a, c] of [[16, 0], [0, 16], [-1, 3], [3, -1], [1.5, 2], [2, Number.NaN], ['3', 4], [255, 255]]) {
    assert.throws(() => referenceAllow(a, c), RangeError, `${a},${c}`);
    assert.throws(() => encodeInputs(a, c), RangeError);
    assert.throws(() => assertInDomain(a, c), RangeError);
  }
});

test('output pin order and padding: allow is the last signal, one byte, high bits zero', async () => {
  const { netlist } = await built();
  const bytes = hexToBytes(netlist.hex);
  const c = load(bytes, 8, 1);
  assert.equal(c.nSignals, 2 + 8 + netlist.gateCount);
  for (const { amount, cap } of allPairs()) {
    const out = beat(c, [], pinsOf(amount, cap)).outputs;
    assert.equal(out.length, 1);
    const packed = pack(out);
    assert.equal(packed.length, 1);
    assert.equal(packed[0] >> 1, 0, 'padding bits 1-7 are zero');
    assert.ok(unpackOutputStrict(packed, 1).ok);
  }
  // Appending one more gate (NOT of the old last signal) moves the output: every answer flips, and the check fails.
  const last = 2 + 8 + netlist.gateCount - 1;
  const extended = new Uint8Array([...bytes, ...encodeNandRecords([{ a: 1, b: last }])]);
  assert.deepEqual(beat(load(extended, 8, 1), [], pinsOf(3, 9)).outputs, [0]);
  const r = await checkCandidate({ netlistBytes: extended });
  assert.equal(r.status, CHECK_STATUS.FAILED);
  assert.equal(r.mismatchCount, 256);
  assert.ok(!unpackOutputStrict(Uint8Array.of(0b11), 1).ok, 'non-zero padding is refused');
});

test('netlist is well-formed TAP-02 and NAND-only (no LATCH, no REF, no state)', async () => {
  const { netlist } = await built();
  const bytes = hexToBytes(netlist.hex);
  assert.equal(bytes.length, netlist.gateCount * 7);
  assert.equal(netlist.byteLength, bytes.length);
  const els = decode(bytes, 8);
  assert.equal(els.length, PINNED.gateCount);
  assert.ok(els.every((e) => e.op === NAND && e.ins.every((s) => s < e.firstOut)));
  const c = load(bytes, 8, 1);
  assert.deepEqual(c.counts, { nand: PINNED.gateCount, latch: 0, ref: 0 });
  assert.equal(c.nState, 0);
  assert.deepEqual(netlist.counts, { nand: PINNED.gateCount, latch: 0, ref: 0 });
  assert.equal(nandOnlyScan(bytes).ok, true);
  // The scanner and the checker refuse LATCH, REF, unknown opcodes and truncation.
  const latch = new Uint8Array([...bytes, 0x01, 0, 0, 2]);
  assert.equal(nandOnlyScan(latch).ok, false);
  assert.equal((await checkCandidate({ netlistBytes: latch })).status, CHECK_STATUS.FAILED);
  const withRef = bytes.slice(); withRef[7] = 0x02;
  assert.equal(nandOnlyScan(withRef).ok, false);
  assert.equal((await checkCandidate({ netlistBytes: bytes.slice(0, bytes.length - 3) })).status, CHECK_STATUS.FAILED);
  assert.equal((await checkCandidate({ netlistBytes: new Uint8Array(0) })).status, CHECK_STATUS.FAILED);
  // A forward reference (gate reads a later signal) is ill-formed.
  const fwd = encodeNandRecords([{ a: 2, b: 11 }, { a: 1, b: 10 }]);
  const r = await checkCandidate({ netlistBytes: fwd });
  assert.equal(r.status, CHECK_STATUS.FAILED);
  assert.match(r.errors.join(' '), /well-formedness/);
});

test('deterministic: identical spec and compiler version give byte-identical netlist, hashes and artifact', async () => {
  const a1 = await buildCandidate(specText());
  const a2 = await buildCandidate(JSON.parse(specText()));
  assert.equal(candidateJson(a1), candidateJson(a2));
  assert.equal(a1.spec.sha256, PINNED.specSha256);
  assert.equal(a1.netlist.sha256, PINNED.netlistSha256);
  assert.equal(a1.netlist.gateCount, PINNED.gateCount);
  assert.equal(sha(hexToBytes(a1.netlist.hex)), PINNED.netlistSha256);
  assert.equal(await artifactHash(a1), a1.artifactSha256);
  assert.deepEqual(a1.compiler, { name: 'tapemind-candidate-compiler', version: COMPILER.version });
  assert.ok(!/createdAt|generatedAt|timestamp/i.test(candidateJson(a1)), 'no timestamps in the artifact');
  // Every construction is deterministic too, and the smallest passing one is selected.
  for (const name of Object.keys(CONSTRUCTIONS)) assert.deepEqual(compileConstruction(name).bytes, compileConstruction(name).bytes);
  const sizes = a1.selection.candidates.map((c) => c.gateCount);
  assert.equal(a1.netlist.gateCount, Math.min(...sizes));
  assert.ok(a1.selection.candidates.every((c) => c.status === CHECK_STATUS.PASSED && c.coverage === '256/256'));
  // Same through the CLI, twice, into files.
  const dir = mkdtempSync(join(tmpdir(), 'tapemind-cand-'));
  try {
    const f1 = join(dir, 'a.json'); const f2 = join(dir, 'b.json');
    assert.equal(cli(['candidate', '--spec', SPEC_FILE, '--out', f1]).code, 0);
    assert.equal(cli(['candidate', '--spec', 'spend-cap', '--out', f2]).code, 0);
    assert.equal(readFileSync(f1, 'utf8'), readFileSync(f2, 'utf8'));
    assert.equal(readFileSync(f1, 'utf8'), candidateJson(a1));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dead-gate pruning keeps record order and the output gate last', () => {
  const g = [{ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 2, b: 11 }]; // gate 10 unused
  assert.deepEqual(pruneDeadGates(g, 8), [{ a: 1, b: 3 }, { a: 2, b: 10 }]);
  const ir = compileConstruction('borrow-ripple');
  for (const { amount, cap } of allPairs()) assert.deepEqual(evalIr(ir, encodeInputs(amount, cap)), [amount <= cap ? 1 : 0]);
});

test('malformed or unsupported specs are refused before anything is generated', async () => {
  const base = JSON.parse(specText());
  const variants = {
    popcount: JSON.parse(readFileSync(join(ROOT, 'examples', 'specs', 'popcount8.json'), 'utf8')),
    strictLess: { ...base, definition: { ...base.definition, op: '<' } },
    greaterEq: { ...base, definition: { ...base.definition, op: '>=' } },
    swappedFields: { ...base, definition: { ...base.definition, left: { lsb: 4, width: 4 }, right: { lsb: 0, width: 4 } } },
    constCap: { ...base, definition: { ...base.definition, right: { const: 9 } } },
    renamedInputs: { ...base, inputs: ['cap0', 'cap1', 'cap2', 'cap3', 'amount0', 'amount1', 'amount2', 'amount3'], inputSemantics: {} },
    extraOutput: { ...base, outputs: ['allow', 'deny'], definition: { type: 'expr', outputs: { allow: 'amount0', deny: 'cap0' } } },
    table: { ...base, definition: { type: 'table', rows: Array.from({ length: 256 }, (_, x) => ((x & 15) <= (x >> 4) ? 1 : 0)) } },
    sequential: { ...base, kind: 'sequential' },
    wrongFormat: { ...base, format: 'tapemind-spec/9' },
  };
  for (const [name, v] of Object.entries(variants)) await assert.rejects(buildCandidate(v), InputError, name);
  await assert.rejects(buildCandidate('{not json'), InputError);
  await assert.rejects(buildCandidate(null), InputError);
  const r = cli(['candidate', '--spec', join(ROOT, 'examples', 'specs', 'popcount8.json')]);
  assert.equal(r.code, 2);
  assert.ok(!r.out.includes(PASS_LABEL));
  assert.match(r.out, /unsupported spec/);
});

test('a faulty generator never produces a success label', async () => {
  const wrong = { 'off-by-one': (g) => { // computes amount < cap (wrong on every amount == cap)
    let c = 0; // carry-in 0 instead of 1
    for (let i = 0; i < 4; i++) {
      const x = g.input(POLICY.capPins[i]); const y = g.not(g.input(POLICY.amountPins[i]));
      c = g.nand(g.nand(x, y), g.nand(c, g.or(x, y)));
    }
    return c;
  } };
  const a = await buildCandidate(specText(), { constructions: wrong });
  assert.equal(a.check.status, CHECK_STATUS.FAILED);
  assert.equal(a.check.passed, false);
  assert.notEqual(a.check.label, PASS_LABEL);
  assert.equal(a.netlist, null);
  assert.equal(a.selection.selected, null);
  assert.equal(a.lifecycle.find((s) => s.id === 'local_exhaustive_check_passed').reached, false);
  assert.ok(a.check.mismatchCount >= 16);
  const eq = a.check.mismatches.find((m) => m.amount === m.cap);
  assert.ok(eq, 'a concrete amount == cap counterexample is reported');
  assert.equal(eq.expectedAllow, 1); assert.equal(eq.actualAllow, 0);
  const text = candidateJson(a) + renderCandidateText(a);
  assert.ok(!text.includes(PASS_LABEL) && !text.includes('LOCAL CHECK PASSED'));
  // One good and one bad construction: nothing is selected, still no pass.
  const mixed = await buildCandidate(specText(), { constructions: { ...CONSTRUCTIONS, ...wrong } });
  assert.equal(mixed.check.status, CHECK_STATUS.FAILED);
  assert.equal(mixed.netlist, null);
  // A construction that crashes fails closed too.
  const crash = await buildCandidate(specText(), { constructions: { boom: () => { throw new Error('generator bug'); } } });
  assert.equal(crash.check.status, CHECK_STATUS.FAILED);
  assert.match(crash.check.errors.join(' '), /generator bug/);
  const none = await buildCandidate(specText(), { constructions: { nothing: () => undefined } });
  assert.equal(none.check.status, CHECK_STATUS.FAILED);
});

test('verifier mismatch, incomplete sweep or hash mismatch can never pass', async () => {
  const ok = { checked: 256, total: 256, mismatches: [], errors: [], structuralOk: true, hashesOk: true, witnesses: ['reference', 'tap02-simulator'] };
  assert.equal(decideStatus(ok).status, CHECK_STATUS.PASSED);
  for (const bad of [{ checked: 255 }, { checked: 0 }, { total: 255 }, { checked: 257, total: 257 }, { mismatches: [{}] }, { mismatches: undefined }, { errors: ['x'] }, { errors: undefined }, { structuralOk: false }, { structuralOk: undefined }, { hashesOk: false }, { hashesOk: 'yes' }, { witnesses: ['reference'] }, { witnesses: ['tap02-simulator'] }, { witnesses: undefined }]) {
    const d = decideStatus({ ...ok, ...bad });
    assert.equal(d.status, CHECK_STATUS.FAILED, JSON.stringify(bad));
    assert.equal(d.label, FAIL_LABEL);
  }
  const { netlist, spec } = await built();
  const bytes = hexToBytes(netlist.hex);
  // A declared hash that does not recompute fails, even with a correct netlist.
  assert.equal((await checkCandidate({ netlistBytes: bytes, declaredNetlistSha256: '0x' + '00'.repeat(32) })).status, CHECK_STATUS.FAILED);
  assert.equal((await checkCandidate({ netlistBytes: bytes, spec: spec.document, declaredSpecSha256: '0x' + '11'.repeat(32) })).status, CHECK_STATUS.FAILED);
  // A one-bit change in the last gate's input fails.
  const mutated = bytes.slice(); mutated[mutated.length - 1] ^= 1;
  assert.equal((await checkCandidate({ netlistBytes: mutated })).status, CHECK_STATUS.FAILED);
  // A well-formed netlist for the wrong function (cap <= amount) gives concrete counterexamples.
  const wrong = compileConstruction('swapped', (g) => CONSTRUCTIONS['borrow-ripple']({ input: (i) => g.input((i + 4) % 8), not: g.not.bind(g), or: g.or.bind(g), nand: g.nand.bind(g) }));
  const r = await checkCandidate({ netlistBytes: wrong.bytes, ir: wrong, spec: spec.document });
  assert.equal(r.status, CHECK_STATUS.FAILED);
  assert.equal(r.coverage.checked, 256);
  assert.ok(r.mismatchCount > 0);
  for (const m of r.mismatches) {
    assert.ok(Number.isInteger(m.amount) && Number.isInteger(m.cap) && m.amount !== m.cap);
    assert.equal(m.expectedAllow, m.amount <= m.cap ? 1 : 0);
    assert.notEqual(m.actualAllow, m.expectedAllow);
  }
  // The IR witness alone can never certify: with the TAP-02 simulator missing, no pass.
  assert.equal(decideStatus({ ...ok, witnesses: ['reference', 'compiler-ir', 'declared-spec'] }).status, CHECK_STATUS.FAILED);
});

test('CLI --check re-verifies an artifact from scratch and fails closed on tampering', async () => {
  const a = await built();
  const dir = mkdtempSync(join(tmpdir(), 'tapemind-chk-'));
  const write = (name, obj) => { const f = join(dir, name); writeFileSync(f, candidateJson(obj)); return f; };
  try {
    const good = cli(['candidate', '--check', write('good.json', a)]);
    assert.equal(good.code, 0);
    assert.match(good.out, /VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN/);
    // Netlist bytes changed, hashes left alone -> hash mismatch, exit 2, no pass.
    const t1 = structuredClone(a); t1.netlist.hex = t1.netlist.hex.slice(0, -2) + 'ff';
    const r1 = cli(['candidate', '--check', write('t1.json', t1)]);
    assert.notEqual(r1.code, 0); assert.ok(!r1.out.includes(PASS_LABEL));
    // A wrong but well-formed netlist with every hash recomputed consistently -> mismatch, exit 1, counterexamples.
    const bad = compileConstruction('swapped', (g) => CONSTRUCTIONS['borrow-ripple']({ input: (i) => g.input((i + 4) % 8), not: g.not.bind(g), or: g.or.bind(g), nand: g.nand.bind(g) }));
    const t2 = structuredClone(a);
    t2.netlist.hex = bytesToHex(bad.bytes); t2.netlist.sha256 = sha(bad.bytes); t2.netlist.gateCount = bad.gates.length; t2.netlist.byteLength = bad.bytes.length; t2.netlist.counts.nand = bad.gates.length;
    t2.artifactSha256 = await artifactHash(t2);
    const r2 = cli(['candidate', '--check', write('t2.json', t2)]);
    assert.equal(r2.code, 1);
    assert.match(r2.out, /counterexample: amount=\d+ cap=\d+ expected allow=\d actual allow=\d/);
    assert.ok(!r2.out.includes(PASS_LABEL));
    // Claims of an on-chain / taped-out state are refused even with a recomputed artifact hash.
    const t3 = structuredClone(a); t3.onChain = true; t3.artifactSha256 = await artifactHash(t3);
    assert.equal((await recheckArtifact(t3)).status, CHECK_STATUS.FAILED);
    const t4 = structuredClone(a); t4.tapedOut = true; t4.artifactSha256 = await artifactHash(t4);
    assert.equal((await recheckArtifact(t4)).status, CHECK_STATUS.FAILED);
    // Editing any field without fixing the artifact hash fails.
    const t5 = structuredClone(a); t5.netlist.gateCount = 3;
    assert.equal((await recheckArtifact(t5)).status, CHECK_STATUS.FAILED);
    assert.equal(cli(['candidate', '--check', join(dir, 'missing.json')]).code, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a local candidate cannot be mistaken for an on-chain circuit or a live report', async () => {
  const a = await built();
  assert.equal(a.format, CANDIDATE_FORMAT);
  assert.notEqual(a.format, REPORT_FORMAT);
  assert.equal(a.stage, STAGE_LABEL);
  assert.equal(a.stage, 'LOCAL CANDIDATE — NOT TAPED OUT');
  assert.equal(a.onChain, false); assert.equal(a.tapedOut, false); assert.equal(a.liveVerification, null); assert.equal(a.networkAccess, 'none');
  for (const k of ['chain', 'subject', 'circuit', 'implementation', 'mode', 'result', 'reportSha256']) assert.ok(!(k in a), k);
  const json = candidateJson(a); const text = renderCandidateText(a);
  for (const t of [json, text]) {
    assert.ok(!/VERIFIED AGAINST SPEC/.test(t), 'never the unqualified live label');
    assert.ok(!/\bsafe\b|production-ready|audited and/i.test(t.replace(/not a real-money safety guarantee/gi, '')), 'no safety claims');
    assert.match(t, /NOT ON-CHAIN/); assert.match(t, /NOT TAPED OUT/);
  }
  assert.deepEqual(a.lifecycle.map((s) => [s.id, s.reached]), [['generated_local_candidate', true], ['local_exhaustive_check_passed', true], ['live_onchain_verification', false], ['taped_out_deployed', false]]);
  assert.equal(a.guardian.promotion, 'never automatic');
  // Readiness never counts it; the watcher refuses it as a baseline; the re-checker refuses live reports.
  const c = readinessChecklist(JSON.parse(json));
  for (const id of ['spec_match', 'coverage', 'netlist_binding']) assert.equal(c.items.find((i) => i.id === id).state, 'not met', id);
  assert.match(c.items.find((i) => i.id === 'spec_match').detail, /LOCAL CANDIDATE/);
  const dir = mkdtempSync(join(tmpdir(), 'tapemind-sep-'));
  try {
    const f = join(dir, 'cand.json'); writeFileSync(f, json);
    const w = cli(['watch', '--network', 'mock', '--once', '--baseline', f]);
    assert.equal(w.code, 2); assert.match(w.out, /cannot be a watch baseline/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const live = JSON.parse(readFileSync(join(ROOT, 'examples', 'live', 'live-bsc-3151.json'), 'utf8'));
  const rl = await recheckArtifact(live);
  assert.equal(rl.status, CHECK_STATUS.FAILED);
  assert.match(rl.errors.join(' '), /not a local candidate artifact/);
});

test('the user\'s live BSC #3151 reports are unchanged byte for byte', () => {
  assert.equal(sha(readFileSync(join(ROOT, 'examples', 'live', 'live-bsc-3151.json'))), '0x71b70a62bea433064701df9d6c2e1df717710b18eeb5b9c4057406f9568347bb');
  assert.equal(sha(readFileSync(join(ROOT, 'examples', 'live', 'live-bsc-3151.txt'))), '0x4b091f21178671adb00774f79e59e296f7282da8157ea96cf38522bf935e4f4f');
});

test('separation: live verify/watch code never imports the generator; the generator never touches the network', () => {
  const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
  const importsCandidate = /(from\s*|import\s*\(\s*)['"][^'"]*candidate\//;
  for (const f of ['verify.js', 'watcher.js', 'report.js', 'rpc.js', 'adapter.js', 'session.js', 'readiness.js', 'networks.js', 'mocknode.js', 'spec.js', 'tap02.js']) assert.ok(!importsCandidate.test(read('src', 'core', f)), f);
  const cliSrc = read('bin', 'tapemind.js');
  assert.ok(!/^import .*candidate/m.test(cliSrc), 'CLI loads the generator only inside the candidate command');
  for (const f of ['policy.js', 'compiler.js', 'check.js', 'artifact.js']) {
    const src = read('src', 'candidate', f);
    assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|rpc\.js|adapter\.js|session\.js|mocknode\.js|networks\.js|from 'node:/.test(src), f);
  }
  // Every construction emits only NAND records (opcode 0x00 at every 7th byte).
  for (const name of Object.keys(CONSTRUCTIONS)) { const b = compileConstruction(name).bytes; for (let p = 0; p < b.length; p += 7) assert.equal(b[p], 0x00, `${name} byte ${p}`); }
  // The reference does not depend on the compiler or on the spec evaluator.
  const policySrc = read('src', 'candidate', 'policy.js');
  const policyImports = policySrc.match(/^import .*$/gm) ?? [];
  assert.deepEqual(policyImports, ["import { InputError } from '../core/hex.js';"]);
});

test('UI: the local candidate panel is served and labelled local-only', async () => {
  const html = readFileSync(join(ROOT, 'src', 'web', 'index.html'), 'utf8');
  assert.match(html, /id="panel-candidate"/);
  assert.match(html, /LOCAL CANDIDATE — NOT TAPED OUT/);
  const app = readFileSync(join(ROOT, 'src', 'web', 'app.js'), 'utf8');
  assert.match(app, /import\('\.\.\/candidate\/artifact\.js'\)/);
  assert.match(app, /NOT RUN — NO PASS/);
  assert.ok(!/s-VERIFIED_AGAINST_SPEC[^\n]*cand|cand[^\n]*s-VERIFIED_AGAINST_SPEC/.test(app), 'candidate panel never uses the live green style');
  const { resolvePath } = await import('../scripts/serve.js');
  assert.equal(resolvePath('/src/candidate/artifact.js'), join(ROOT, 'src', 'candidate', 'artifact.js'));
});

test('the shipped example artifact in examples/candidates equals a fresh local build', async () => {
  const a = await built();
  assert.equal(readFileSync(join(ROOT, 'examples', 'candidates', 'spend-cap-candidate.json'), 'utf8'), candidateJson(a));
  assert.equal(readFileSync(join(ROOT, 'examples', 'candidates', 'spend-cap-candidate.txt'), 'utf8'), renderCandidateText(a));
});
