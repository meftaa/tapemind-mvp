// Offline re-check of saved Arena reports (src/arena/recheck.js, `tapemind arena --check`).
// LOCAL ONLY — NOT TAPED OUT. The saved report is untrusted input: these tests edit it in many
// ways, recompute its own hash each time, and require the re-check to fail closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONSTRUCTIONS, compileConstruction } from '../src/candidate/compiler.js';
import { hexToBytes } from '../src/core/hex.js';
import * as recheckModule from '../src/arena/recheck.js';
import { recheckArenaReport, renderRecheckText, recheckJson, diffJson, RECHECK_STATUS, RECHECK_FORMAT } from '../src/arena/recheck.js';
import { runArena, arenaJson, arenaReportHash, makeArenaCandidate, candidateFileHash, ARENA_STATUS, ARENA_STAGE } from '../src/arena/arena.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_FILE = join(ROOT, 'examples', 'specs', 'spend-cap.json');
const REPORT_FILE = join(ROOT, 'examples', 'arena', 'arena-spend-cap.json');
const CAND_FILES = ['borrow-ripple', 'mux-chain'].map((n) => join(ROOT, 'examples', 'arena', 'candidates', `${n}.json`));
const SPEC_SHA = '0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde';
const specText = () => readFileSync(SPEC_FILE, 'utf8');
const savedText = () => readFileSync(REPORT_FILE, 'utf8');
const candidates = () => CAND_FILES.map((f) => JSON.parse(readFileSync(f, 'utf8')));
const cli = (args, cwd = ROOT) => {
  try { return { code: 0, out: execFileSync(process.execPath, [join(ROOT, 'bin', 'tapemind.js'), ...args], { cwd, stdio: 'pipe' }).toString() }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
};
const withTmp = async (fn) => { const dir = mkdtempSync(join(tmpdir(), 'tapemind-recheck-')); try { return await fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); } };
// Edit a parsed report, then recompute its own hash, as someone covering their tracks would.
const forge = async (edit) => { const r = JSON.parse(savedText()); edit(r); r.reportSha256 = await arenaReportHash(r); return r; };
const assertFailedClosed = (res) => {
  assert.equal(res.status, RECHECK_STATUS.FAILED);
  assert.equal(res.matches, false);
  assert.equal(res.promoted, false); assert.equal(res.selected, null); assert.equal(res.tapedOut, false);
  assert.ok(res.problems.length > 0);
};

test('an unchanged saved report is reproduced exactly; formatting and key order are ignored, string values are not', async () => {
  const res = await recheckArenaReport(savedText(), specText(), candidates());
  assert.equal(res.format, RECHECK_FORMAT);
  assert.equal(res.status, RECHECK_STATUS.REPRODUCED);
  assert.equal(res.matches, true);
  assert.equal(res.saved.selfHashValid, true);
  assert.equal(res.reproduced.reportSha256, JSON.parse(savedText()).reportSha256);
  assert.equal(res.reproduced.specSha256, SPEC_SHA);
  assert.deepEqual(res.problems, []); assert.deepEqual(res.differences, []); assert.equal(res.differenceCount, 0);
  // Candidate files may be given in any order.
  assert.equal((await recheckArenaReport(savedText(), specText(), candidates().reverse())).status, RECHECK_STATUS.REPRODUCED);
  // Whitespace-only and key-order changes: minified, re-indented with tabs and CRLF, keys reversed.
  const parsed = JSON.parse(savedText());
  const reverseKeys = (v) => (Array.isArray(v) ? v.map(reverseKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reverseKeys(v[k])])) : v);
  for (const text of [JSON.stringify(parsed), JSON.stringify(parsed, null, '\t').replace(/\n/g, '\r\n'), `\n\n  ${JSON.stringify(reverseKeys(parsed), null, 1)}  \n`]) {
    assert.equal((await recheckArenaReport(text, specText(), candidates())).status, RECHECK_STATUS.REPRODUCED);
  }
  // Whitespace inside a string value is content: caught by the self-hash, and still caught with the hash recomputed.
  const padded = savedText().replace('"tapemind-local-arena"', '"tapemind-local-arena "');
  const p1 = await recheckArenaReport(padded, specText(), candidates());
  assertFailedClosed(p1); assert.equal(p1.saved.selfHashValid, false);
  const p2 = await recheckArenaReport(await forge((r) => { r.arena.name += ' '; }), specText(), candidates());
  assertFailedClosed(p2); assert.equal(p2.saved.selfHashValid, true); assert.equal(p2.differences[0].path, 'arena.name');
  // CLI: exit 0, and the same result from the files on disk, from any working directory.
  await withTmp(async (dir) => {
    const out = join(dir, 'recheck.json');
    const c = cli(['arena', '--check', REPORT_FILE, '--spec', SPEC_FILE, ...CAND_FILES, '--out', out], dir);
    assert.equal(c.code, 0, c.out);
    assert.match(c.out, /SAVED ARENA REPORT REPRODUCED FROM THE SUPPLIED FILES — CONSISTENCY CHECK ONLY — NOT ON-CHAIN/);
    assert.match(c.out, /LOCAL ONLY — NOT TAPED OUT/);
    assert.equal(readFileSync(out, 'utf8'), recheckJson(res), 'CLI and API agree byte for byte');
    // A report made with --builtin re-checks with --builtin too (the same two constructions).
    assert.equal(cli(['arena', '--check', REPORT_FILE, '--spec', SPEC_FILE, '--builtin'], dir).code, 0);
  });
});

test('edited report fields are caught even when the report\'s own hash is recomputed', async () => {
  const edits = [
    ['candidate status', (r) => { r.candidates[1].status = 'FAILED_CLOSED'; }, 'candidates[1].status'],
    ['candidate passed flag', (r) => { r.candidates[1].passed = false; }, 'candidates[1].passed'],
    ['candidate reasons', (r) => { r.candidates[0].reasons = ['looks fine']; }, 'candidates[0].reasons[0]'],
    ['NAND count metric', (r) => { r.candidates[1].metrics.nandCount = 19; }, 'candidates[1].metrics.nandCount'],
    ['netlist byte metric', (r) => { r.candidates[0].metrics.netlistBytes = 133; }, 'candidates[0].metrics.netlistBytes'],
    ['logic depth metric', (r) => { r.candidates[1].metrics.logicDepth = 7; }, 'candidates[1].metrics.logicDepth'],
    ['logic depth removed', (r) => { delete r.candidates[0].metrics.logicDepth; }, 'candidates[0].metrics.logicDepth'],
    ['metrics removed', (r) => { r.candidates[0].metrics = null; }, 'candidates[0].metrics'],
    ['coverage', (r) => { r.candidates[0].check.coverage = '255/256'; }, 'candidates[0].check.coverage'],
    ['exhaustive flag', (r) => { r.candidates[1].check.exhaustive = false; }, 'candidates[1].check.exhaustive'],
    ['witness list', (r) => { r.candidates[1].check.witnesses.pop(); }, 'candidates[1].check.witnesses[2]'],
    ['comparison outcome', (r) => { r.comparison.outcome = 'TIE'; }, 'comparison.outcome'],
    ['dominant candidate', (r) => { r.comparison.dominantCandidate = 'mux-chain'; }, 'comparison.dominantCandidate'],
    ['Pareto front', (r) => { r.comparison.paretoFront.push('mux-chain'); }, 'comparison.paretoFront[1]'],
    ['Pareto flag', (r) => { r.comparison.candidates[1].paretoOptimal = true; }, 'comparison.candidates[1].paretoOptimal'],
    ['dominated-by list', (r) => { r.comparison.candidates[1].dominatedBy = []; }, 'comparison.candidates[1].dominatedBy[0]'],
    ['comparison depth', (r) => { r.comparison.candidates[1].logicDepth = 6; }, 'comparison.candidates[1].logicDepth'],
    ['lowest depth', (r) => { r.comparison.lowestLogicDepth.candidates = ['mux-chain']; }, 'comparison.lowestLogicDepth.candidates[0]'],
    ['comparison semantics', (r) => { r.comparisonSemantics = 'tapemind-arena-comparison/9'; }, 'comparisonSemantics'],
    ['weighted score added', (r) => { r.comparison.score = { 'borrow-ripple': 1 }; }, 'comparison.score'],
    ['Arena status', (r) => { r.status = ARENA_STATUS.FAILED; }, 'status'],
    ['label', (r) => { r.label = 'APPROVED'; }, 'label'],
    ['selected', (r) => { r.selected = 'borrow-ripple'; }, 'selected'],
    ['promoted', (r) => { r.promoted = true; }, 'promoted'],
    ['tapedOut', (r) => { r.tapedOut = true; }, 'tapedOut'],
    ['candidate hash', (r) => { r.candidates[0].candidateSha256 = '0x' + '1'.repeat(64); }, 'candidates[0].candidateSha256'],
    ['netlist hash', (r) => { r.candidates[1].netlistSha256 = '0x' + '2'.repeat(64); }, 'candidates[1].netlistSha256'],
    ['spec hash', (r) => { r.spec.sha256 = '0x' + '3'.repeat(64); }, 'spec.sha256'],
    ['spec document', (r) => { r.spec.document.definition.op = '<'; }, 'spec.document.definition.op'],
    ['limitation removed', (r) => { r.limitations.pop(); }, 'limitations[6]'],
    ['metrics label', (r) => { r.metricsLabel = 'gas savings'; }, 'metricsLabel'],
    ['extra field', (r) => { r.approvedBy = 'someone'; }, 'approvedBy'],
    ['field removed', (r) => { delete r.networkAccess; }, 'networkAccess'],
    ['Arena version', (r) => { r.arena.version = '0.0.9'; }, 'arena.version'],
  ];
  for (const [name, edit, path] of edits) {
    const res = await recheckArenaReport(await forge(edit), specText(), candidates());
    assertFailedClosed(res);
    assert.equal(res.saved.selfHashValid, true, `${name}: the forged self-hash is valid, so only the rerun catches it`);
    assert.ok(res.differences.some((d) => d.path === path), `${name}: expected a difference at ${path}, got ${res.differences.map((d) => d.path).join(', ')}`);
    assert.ok(res.differences.some((d) => d.path === 'reportSha256'), `${name}: the forged hash differs from the reproduced one`);
    assert.ok(res.problems.some((p) => p.startsWith('content mismatch:')), name);
  }
  assert.ok((await recheckArenaReport(await forge((r) => { r.arena.version = '0.0.9'; }), specText(), candidates())).problems.some((p) => /Arena version "0\.0\.9"/.test(p)));
  // The first difference is named in the explanation.
  const nand = await recheckArenaReport(await forge((r) => { r.candidates[1].metrics.nandCount = 19; }), specText(), candidates());
  assert.ok(nand.problems.some((p) => /first difference at candidates\[1\]\.metrics\.nandCount: saved 19, reproduced 30/.test(p)), nand.problems.join(' | '));
  // An edit WITHOUT recomputing the hash is a hash error as well as a content mismatch.
  const unhashed = JSON.parse(savedText()); unhashed.candidates[0].metrics.nandCount = 5;
  const h = await recheckArenaReport(unhashed, specText(), candidates());
  assertFailedClosed(h);
  assert.equal(h.saved.selfHashValid, false);
  assert.ok(h.problems.some((p) => p.startsWith('hash error:')));
  // Only the hash changed: a hash error, nothing else.
  const onlyHash = JSON.parse(savedText()); onlyHash.reportSha256 = '0x' + 'a'.repeat(64);
  const oh = await recheckArenaReport(onlyHash, specText(), candidates());
  assertFailedClosed(oh); assert.equal(oh.saved.selfHashValid, false);
  assert.deepEqual(oh.differences.map((d) => d.path), ['reportSha256']);
  // CLI: a forged report exits 2 and says why.
  await withTmp(async (dir) => {
    const f = join(dir, 'forged.json');
    writeFileSync(f, arenaJson(await forge((r) => { r.comparison.outcome = 'TIE'; r.comparison.dominantCandidate = null; })));
    const c = cli(['arena', '--check', f, '--spec', SPEC_FILE, ...CAND_FILES], dir);
    assert.equal(c.code, 2, c.out);
    assert.match(c.out, /RE-CHECK FAILED CLOSED/);
    assert.match(c.out, /comparison\.outcome: saved "TIE" \| reproduced "DOMINATES_ALL_OTHERS"/);
  });
});

test('changed or mismatched spec and candidate inputs fail closed', async () => {
  // A different (valid) spec: the same policy with another description, so another spec hash.
  const other = JSON.parse(specText()); other.description += ' (edited)';
  const s = await recheckArenaReport(savedText(), JSON.stringify(other), candidates());
  assertFailedClosed(s);
  assert.ok(s.problems.some((p) => p.startsWith('spec mismatch:')), s.problems.join(' | '));
  // An unsupported spec.
  const u = await recheckArenaReport(savedText(), readFileSync(join(ROOT, 'examples', 'specs', 'popcount8.json'), 'utf8'), candidates());
  assertFailedClosed(u);
  // Missing candidate, extra candidate, swapped candidate, modified candidate.
  const [br, mc] = candidates();
  const missing = await recheckArenaReport(savedText(), specText(), [br]);
  assertFailedClosed(missing);
  assert.ok(missing.problems.some((p) => /candidate mismatch: .*In the saved report but not reproduced: mux-chain/.test(p)), missing.problems.join(' | '));
  const swapped = (hex) => { const b = hexToBytes(hex); for (let p = 0; p < b.length; p += 7) { const a = b.slice(p + 1, p + 4); b.set(b.slice(p + 4, p + 7), p + 1); b.set(a, p + 4); } return b; };
  const twin = await makeArenaCandidate({ id: 'twin', specSha256: SPEC_SHA, netlistBytes: swapped(br.netlist.hex) });
  const extra = await recheckArenaReport(savedText(), specText(), [br, mc, twin]);
  assertFailedClosed(extra);
  assert.ok(extra.problems.some((p) => /Reproduced but not in the saved report: twin/.test(p)));
  const impostor = await makeArenaCandidate({ id: 'mux-chain', specSha256: SPEC_SHA, netlistBytes: swapped(br.netlist.hex) });
  const sw = await recheckArenaReport(savedText(), specText(), [br, impostor]);
  assertFailedClosed(sw);
  assert.ok(sw.differences.some((d) => d.path === 'candidates[1].candidateSha256'));
  const edited = structuredClone(mc); edited.origin = { note: 'edited' }; edited.candidateSha256 = await candidateFileHash(edited);
  assertFailedClosed(await recheckArenaReport(savedText(), specText(), [br, edited]));
  // A wrong-function candidate under the same id cannot reproduce a passing report.
  const wrong = compileConstruction('swapped', (g) => CONSTRUCTIONS['borrow-ripple']({ input: (i) => g.input((i + 4) % 8), not: g.not.bind(g), or: g.or.bind(g), nand: g.nand.bind(g) })).bytes;
  const w = await recheckArenaReport(savedText(), specText(), [br, await makeArenaCandidate({ id: 'mux-chain', specSha256: SPEC_SHA, netlistBytes: wrong })]);
  assertFailedClosed(w);
  assert.equal(w.reproduced.status, ARENA_STATUS.FAILED);
  // A checker that claims only 255/256 cannot reproduce a passing report.
  const partial = async (args) => { const { checkCandidate } = await import('../src/candidate/check.js'); const r = await checkCandidate(args); return { ...r, coverage: { ...r.coverage, checked: 255 } }; };
  assertFailedClosed(await recheckArenaReport(savedText(), specText(), candidates(), { checkFn: partial }));
  // CLI: a different spec file and a missing candidate file both exit 2.
  await withTmp(async (dir) => {
    const sf = join(dir, 'other-spec.json'); writeFileSync(sf, JSON.stringify(other, null, 2));
    assert.equal(cli(['arena', '--check', REPORT_FILE, '--spec', sf, ...CAND_FILES], dir).code, 2);
    const c = cli(['arena', '--check', REPORT_FILE, '--spec', SPEC_FILE, CAND_FILES[0], join(dir, 'nope.json')], dir);
    assert.equal(c.code, 2, c.out);
    assert.match(c.out, /could not be read as JSON/);
  });
});

test('malformed reports, specs and candidate files fail closed with an explanation', async () => {
  const cases = [
    ['not JSON', '{"format": "tapemind-arena-report/1", ', /not valid JSON/],
    ['empty file', '', /not valid JSON/],
    ['JSON array', '[]', /not a JSON object/],
    ['JSON null', 'null', /not a JSON object/],
    ['wrong format', JSON.stringify({ ...JSON.parse(savedText()), format: 'tapemind-report/1' }), /format is "tapemind-report\/1"/],
    ['no reportSha256', JSON.stringify((({ reportSha256, ...rest }) => rest)(JSON.parse(savedText()))), /no valid reportSha256/],
    ['bad reportSha256 shape', JSON.stringify({ ...JSON.parse(savedText()), reportSha256: 'abc' }), /no valid reportSha256/],
    ['uppercase reportSha256', JSON.stringify({ ...JSON.parse(savedText()), reportSha256: JSON.parse(savedText()).reportSha256.toUpperCase().replace('0X', '0x') }), /no valid reportSha256/],
    ['candidates not a list', JSON.stringify({ ...JSON.parse(savedText()), candidates: {} }), /no candidates list/],
    ['live report', readFileSync(join(ROOT, 'examples', 'live', 'live-bsc-3151.json'), 'utf8'), /Live, mock, candidate and re-check reports are not Arena reports/],
    ['candidate artifact', readFileSync(join(ROOT, 'examples', 'candidates', 'spend-cap-candidate.json'), 'utf8'), /not Arena reports/],
  ];
  for (const [name, text, re] of cases) {
    const res = await recheckArenaReport(text, specText(), candidates());
    assertFailedClosed(res);
    assert.ok(res.problems.some((p) => re.test(p)), `${name}: ${res.problems.join(' | ')}`);
  }
  // A re-check result is not an Arena report and cannot be re-checked as one.
  const rc = await recheckArenaReport(savedText(), specText(), candidates());
  assertFailedClosed(await recheckArenaReport(recheckJson(rc), specText(), candidates()));
  // Missing, empty or malformed spec; non-list or non-object candidates.
  for (const spec of [undefined, null, '', '{', '{"format":"tapemind-spec/1"}']) assertFailedClosed(await recheckArenaReport(savedText(), spec, candidates()));
  for (const list of [undefined, null, 'x', [], [null, 5], [{}, {}]]) assertFailedClosed(await recheckArenaReport(savedText(), specText(), list));
  // CLI: each problem exits 2 with a clear message.
  await withTmp(async (dir) => {
    const bad = join(dir, 'bad.json'); writeFileSync(bad, '{ not json');
    const r1 = cli(['arena', '--check', bad, '--spec', SPEC_FILE, ...CAND_FILES], dir);
    assert.equal(r1.code, 2); assert.match(r1.out, /not valid JSON/);
    const r2 = cli(['arena', '--check', '--spec', SPEC_FILE, ...CAND_FILES], dir);
    assert.equal(r2.code, 2); assert.match(r2.out, /--check needs the saved Arena report file/);
    const r3 = cli(['arena', '--check', REPORT_FILE, ...CAND_FILES], dir);
    assert.equal(r3.code, 2); assert.match(r3.out, /--spec is required/);
    const r4 = cli(['arena', '--check', REPORT_FILE, '--spec', 'spend-cap', ...CAND_FILES], dir);
    assert.equal(r4.code, 2); assert.match(r4.out, /spec file not found: spend-cap/);
    const r5 = cli(['arena', '--check', join(dir, 'missing.json'), '--spec', SPEC_FILE, ...CAND_FILES], dir);
    assert.equal(r5.code, 2); assert.match(r5.out, /saved Arena report not found/);
    const garbled = join(dir, 'garbled.json'); writeFileSync(garbled, '{"format":');
    const r6 = cli(['arena', '--check', REPORT_FILE, '--spec', SPEC_FILE, CAND_FILES[0], garbled], dir);
    assert.equal(r6.code, 2); assert.match(r6.out, /candidate mismatch/);
  });
});

test('a re-check never upgrades a result: failed-closed reports stay failed, and a pass needs every check', async () => {
  // A genuinely failed-closed Arena report reproduces exactly but is never exit 0.
  const [br] = candidates();
  const failed = await runArena(specText(), [br]);
  assert.equal(failed.status, ARENA_STATUS.FAILED);
  const res = await recheckArenaReport(arenaJson(failed), specText(), [br]);
  assert.equal(res.status, RECHECK_STATUS.REPRODUCED_FAILED_CLOSED);
  assert.equal(res.matches, true);
  assert.match(renderRecheckText(res), /no comparison result to rely on/);
  // Upgrading that failed report to COMPLETE, with the hash recomputed, is caught.
  const upgraded = structuredClone(failed);
  upgraded.status = ARENA_STATUS.COMPLETE; upgraded.errors = []; upgraded.reportSha256 = await arenaReportHash(upgraded);
  const up = await recheckArenaReport(upgraded, specText(), [br]);
  assertFailedClosed(up);
  assert.ok(up.problems.some((p) => p.startsWith('status mismatch:')));
  await withTmp(async (dir) => {
    const f = join(dir, 'failed.json'); writeFileSync(f, arenaJson(failed));
    const c = cli(['arena', '--check', f, '--spec', SPEC_FILE, CAND_FILES[0]], dir);
    assert.equal(c.code, 3, c.out);
    assert.match(c.out, /RECORDS A FAILED-CLOSED ARENA/);
  });
  // The decision needs a valid self-hash AND a canonical match: diffJson itself is exact.
  assert.deepEqual(diffJson({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }).differences, []);
  assert.deepEqual(diffJson({ a: 1 }, { a: '1' }).differences.map((d) => d.path), ['a']);
  assert.deepEqual(diffJson({ a: [1] }, { a: [1, 2] }).differences.map((d) => d.path), ['a[1]']);
  assert.deepEqual(diffJson({ a: null }, { a: {} }).differences.map((d) => d.path), ['a']);
});

test('scope limit: a consistent replacement of the report AND its inputs is not detectable', async () => {
  // Someone replaces a candidate file and regenerates the report from it. The re-check passes,
  // because it only checks consistency with the supplied files. The result says so.
  const [br, mc] = candidates();
  const replaced = structuredClone(mc); replaced.origin = { note: 'replaced' }; replaced.candidateSha256 = await candidateFileHash(replaced);
  const regenerated = await runArena(specText(), [br, replaced]);
  const res = await recheckArenaReport(arenaJson(regenerated), specText(), [br, replaced]);
  assert.equal(res.status, RECHECK_STATUS.REPRODUCED);
  assert.notEqual(regenerated.reportSha256, JSON.parse(savedText()).reportSha256, 'it is a different report');
  const text = renderRecheckText(res);
  for (const s of ['Consistency and reproducibility check only', 'not authentication, not a signature and not tamper-proof storage', 'does not prove where the spec or candidate files came from', 'cannot establish which version was the original', 'does not prove that the specification is appropriate', 'establish on-chain behaviour']) assert.ok(text.includes(s), s);
});

test('the re-check is offline, never selects or promotes, and keeps paths Windows-safe', async () => {
  const src = readFileSync(join(ROOT, 'src', 'arena', 'recheck.js'), 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|rpc\.js|adapter\.js|session\.js|mocknode\.js|networks\.js|watcher\.js|verify\.js|from 'node:|import\('node:/.test(src));
  const imports = (src.match(/^import .* from '([^']+)';$/gm) ?? []).map((l) => l.match(/'([^']+)'/)[1]).sort();
  assert.deepEqual(imports, ['../core/hex.js', './arena.js']);
  assert.ok(!/eth_send|eth_sign|personal_sign|signTransaction|privateKey|mnemonic|window\.ethereum|eth_requestAccounts|sendTransaction|tapeOut\(|deploy\(/i.test(src));
  for (const name of Object.keys(recheckModule)) assert.ok(!/sign|send|deploy|tapeout|promote|execute|release|wallet/i.test(name), name);
  const saved = { fetch: globalThis.fetch, WebSocket: globalThis.WebSocket };
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('network is forbidden'); };
  globalThis.WebSocket = function () { calls++; throw new Error('network is forbidden'); };
  try {
    const res = await recheckArenaReport(savedText(), specText(), candidates());
    assert.equal(res.status, RECHECK_STATUS.REPRODUCED);
    assert.equal(calls, 0);
    assert.equal(res.networkAccess, 'none'); assert.equal(res.onChain, false); assert.equal(res.tapedOut, false);
    assert.equal(res.promoted, false); assert.equal(res.selected, null); assert.equal(res.advisoryOnly, true);
    assert.equal(res.stage, ARENA_STAGE);
    const json = recheckJson(res);
    assert.ok(!/[A-Za-z]:\\\\|\/home\/|\/tmp\/|\/Users\/|examples[\\/]/.test(json), 'no machine-specific paths in the re-check result');
  } finally { globalThis.fetch = saved.fetch; globalThis.WebSocket = saved.WebSocket; }
  // The shipped example report and candidate files are unchanged by the re-check.
  const before = [savedText(), ...CAND_FILES.map((f) => readFileSync(f, 'utf8'))];
  assert.equal(cli(['arena', '--check', REPORT_FILE, '--spec', SPEC_FILE, ...CAND_FILES]).code, 0);
  assert.deepEqual([savedText(), ...CAND_FILES.map((f) => readFileSync(f, 'utf8'))], before);
  // Live verify/watch and candidate code never import the re-check.
  const importsRecheck = /(from\s*|import\s*\(\s*)['"][^'"]*recheck/;
  for (const f of ['verify.js', 'watcher.js', 'report.js', 'session.js', 'readiness.js']) assert.ok(!importsRecheck.test(readFileSync(join(ROOT, 'src', 'core', f), 'utf8')), f);
  assert.ok(!/^import .*arena/m.test(readFileSync(join(ROOT, 'bin', 'tapemind.js'), 'utf8')));
  const self = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.ok(!/import\.meta\.url\)\s*\.pathname/.test(self));
});

test('an older (v1) saved Arena report is refused, never treated as current, and cannot be relabelled as current', async () => {
  // test/fixtures/arena-report-v1-spend-cap.json is the example report that Arena 0.1.0 produced
  // from the same spec and the same two candidate files (format /1: ranked by NAND count, then bytes).
  const V1_FILE = join(ROOT, 'test', 'fixtures', 'arena-report-v1-spend-cap.json');
  const v1Text = readFileSync(V1_FILE, 'utf8');
  const v1 = JSON.parse(v1Text);
  assert.equal(v1.format, 'tapemind-arena-report/1');
  assert.equal(v1.arena.version, '0.1.0');
  assert.equal(v1.reportSha256, await arenaReportHash(v1), 'the v1 fixture is internally consistent');
  assert.ok(!('logicDepth' in v1.candidates[0].metrics));
  const res = await recheckArenaReport(v1Text, specText(), candidates());
  assertFailedClosed(res);
  assert.equal(res.saved.olderFormat, true);
  assert.equal(res.saved.selfHashValid, true, 'its own hash is fine; it is refused for its format');
  assert.equal(res.supportedReportFormat, 'tapemind-arena-report/2');
  assert.equal(res.supportedComparisonSemantics, 'tapemind-arena-comparison/2');
  assert.ok(res.problems[0].includes("older format 'tapemind-arena-report/1'"), res.problems[0]);
  assert.match(res.problems[0], /never treats an older report as current\. Regenerate the report with the current Arena/);
  assert.match(renderRecheckText(res), /OLDER FORMAT — not treated as current/);
  // Relabelling it as /2 (with its hash recomputed) does not make it current: the content differs.
  const relabelled = structuredClone(v1); relabelled.format = 'tapemind-arena-report/2'; relabelled.reportSha256 = await arenaReportHash(relabelled);
  const rl = await recheckArenaReport(relabelled, specText(), candidates());
  assertFailedClosed(rl);
  assert.equal(rl.saved.olderFormat, false);
  for (const path of ['arena.version', 'candidates[0].metrics.logicDepth', 'comparison.outcome', 'comparisonSemantics']) assert.ok(rl.differences.some((d) => d.path === path) || rl.differenceCount > 20, path);
  assert.ok(rl.problems.some((p) => /Arena version "0\.1\.0"; this is version 0\.2\.0/.test(p)), rl.problems.join(' | '));
  assert.ok(rl.problems.some((p) => /comparison semantics \(absent\)/.test(p)), rl.problems.join(' | '));
  // The CLI refuses it with exit 2 and says how to fix it; the fixture is not changed.
  await withTmp(async (dir) => {
    const c = cli(['arena', '--check', V1_FILE, '--spec', SPEC_FILE, ...CAND_FILES], dir);
    assert.equal(c.code, 2, c.out);
    assert.match(c.out, /RE-CHECK FAILED CLOSED/);
    assert.match(c.out, /older format 'tapemind-arena-report\/1'/);
    assert.match(c.out, /Regenerate the report with the current Arena/);
  });
  assert.equal(readFileSync(V1_FILE, 'utf8'), v1Text);
  // Regenerating from the same inputs gives the current shipped report, which re-checks cleanly.
  const regenerated = await runArena(specText(), candidates());
  assert.equal(arenaJson(regenerated), savedText());
  assert.equal((await recheckArenaReport(arenaJson(regenerated), specText(), candidates())).status, RECHECK_STATUS.REPRODUCED);
});
