// Local Sandbox/Arena (limited prototype): compare two or more candidate circuits for ONE
// explicitly supplied spec. LOCAL ONLY — NOT TAPED OUT.
//
// What it does, in order, for every candidate, trusting nothing the candidate file says:
//   1. Parse and structurally validate the candidate file (malformed -> fail closed).
//   2. Recompute every declared hash (candidate/artifact hash, netlist hash, spec hash).
//   3. Require that the candidate was declared for the exact same spec hash as the Arena's spec.
//   4. Run the project's existing deterministic candidate check (src/candidate/check.js) against
//      the Arena's spec: all 256 (amount, cap) pairs, the independent reference, the TAP-02
//      simulator and the declared spec's evaluator must all agree.
//   5. Accept the candidate only if that check passed with exactly 256/256 coverage.
// Correctness first: local structural metrics (NAND count and NAND logic depth) are reported ONLY
// for candidates that passed, and candidates are compared ONLY when every submitted candidate passed.
// Arena 0.2.0 (report format /2, comparison semantics /2) compares the two metrics by Pareto
// dominance: one candidate dominating all others is reported as such, equal points are a tie, and
// metrics that trade off are reported as a trade-off with no overall winner. There is no weighted
// score. Netlist byte length is always 7 x NAND count in this format, so it is shown for reference
// only and never compared. Nothing is ever selected, promoted, rewritten, taped out or deployed:
// the result is advisory evidence for a person.
//
// No network, no RPC, no wallet, no keys, no signing, no transactions, no clock, no randomness.
// The same spec and the same candidate files always give a byte-identical report.

import { bytesToHex, canonicalJson, hexToBytes, InputError, sha256Hex } from '../core/hex.js';
import { normalizeSpec, specHash } from '../core/spec.js';
import { POLICY, assertPolicySpec } from '../candidate/policy.js';
import { CONSTRUCTIONS, compileConstruction, COMPILER } from '../candidate/compiler.js';
import { checkCandidate, CHECK_STATUS, PASS_LABEL, TOTAL_PAIRS } from '../candidate/check.js';
import { recheckArtifact, isCandidateArtifact, CANDIDATE_FORMAT } from '../candidate/artifact.js';
import { LOGIC_DEPTH_LABEL, measureNetlist } from './depth.js';

export const ARENA_VERSION = '0.2.0';
export const ARENA_REPORT_FORMAT = 'tapemind-arena-report/2';
export const COMPARISON_SEMANTICS = 'tapemind-arena-comparison/2';
/** Older Arena report formats. They are recognised only so that the re-check can refuse them clearly. */
export const LEGACY_REPORT_FORMATS = Object.freeze({
  'tapemind-arena-report/1': 'Arena 0.1.0: candidates ranked by NAND count, then netlist byte length; no NAND logic depth and no Pareto comparison',
});
export { LOGIC_DEPTH_LABEL };
export const ARENA_CANDIDATE_FORMAT = 'tapemind-arena-candidate/1';
export const ARENA_STAGE = 'LOCAL ONLY — NOT TAPED OUT';
export const CANDIDATE_STAGE = 'LOCAL CANDIDATE — NOT TAPED OUT';
export const MIN_CANDIDATES = 2;
export const MAX_CANDIDATES = 16;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const MAX_LISTED = 20;

export const ARENA_STATUS = Object.freeze({
  COMPLETE: 'ARENA_COMPARISON_COMPLETE',
  FAILED: 'ARENA_FAILED_CLOSED',
});
export const ARENA_LABELS = Object.freeze({
  [ARENA_STATUS.COMPLETE]: 'LOCAL ARENA COMPARISON COMPLETE — ADVISORY ONLY — NOT ON-CHAIN',
  [ARENA_STATUS.FAILED]: 'LOCAL ARENA FAILED CLOSED — NO COMPARISON RESULT',
});
export const OUTCOME = Object.freeze({
  DOMINATES: 'DOMINATES_ALL_OTHERS',
  TIE: 'TIE',
  TRADE_OFF: 'TRADE_OFF_NO_OVERALL_WINNER',
  NOT_COMPARED: 'NOT_COMPARED',
});
export const COMPARISON_DIMENSIONS = Object.freeze(['nandCount', 'logicDepth']);
export const CANDIDATE_STATUS = Object.freeze({ PASSED: 'PASSED_FULL_LOCAL_CHECK', FAILED: 'FAILED_CLOSED' });

export const METRICS_LABEL = `Local structural metrics, computed deterministically by the Arena from the validated netlist bytes: NAND gate count and ${LOGIC_DEPTH_LABEL}, where inputs are level 0, each NAND is one level more than its deeper input, and the circuit depth is the deepest output. They are not latency, not timing, not gas, not tape-out cost and not financial savings. Netlist byte length is always 7 x NAND count in this format; it is shown for reference only, is not an independent cost metric and is never compared or used to break a tie.`;

export const LIMITATIONS = Object.freeze([
  'Advisory evidence only. The Arena never selects, promotes, rewrites, tapes out or deploys a candidate, and a lower cost is not an approval.',
  'An Arena result does not prove that the specification is appropriate for any purpose.',
  'It does not protect a wallet, enforce a spending limit or move or hold funds.',
  'It does not establish on-chain behaviour: nothing was read from or written to any chain.',
  'It does not make any candidate fit for real-world use. Release would still need a live read-only verification, the Guardian/release gate (not built) and a named human approval.',
  'Supported scope: only the 4-bit "amount <= cap" policy and its 256 input pairs. Callers must reject values outside 0-15 before the circuit.',
  'NAND logic depth only counts gate levels in the netlist graph. Nothing in this project shows that it predicts execution time, timing, gas or cost on TapeOut, so a shallower candidate is not shown to be faster or cheaper.',
]);

export const ARENA_RULES = Object.freeze({
  correctnessFirst: 'A candidate counts as passing only if the full deterministic local check passed on exactly 256/256 input pairs, every declared hash recomputed, and it was declared for this exact spec hash.',
  costOnlyAfterPass: 'Local structural metrics (NAND count and NAND logic depth) are reported only for passing candidates. Logic depth is computed by the Arena from the validated netlist; any depth or metric a candidate file declares is ignored.',
  comparisonRequiresAllPass: 'Candidates are compared only when every submitted candidate passed (at least 2). If any candidate fails, the Arena fails closed and reports no comparison outcome.',
  comparison: 'Two dimensions, NAND count and NAND logic depth, compared by Pareto dominance: a candidate dominates another if it is no worse on both and better on at least one. If one candidate dominates every other, that is reported. Candidates with equal metrics that nothing else beats are a tie. If the Pareto front holds different (NAND count, depth) points, the result is a trade-off with no overall winner. No weighted score is computed.',
  netlistBytes: 'Netlist byte length is exactly 7 x NAND count in this format. It is shown for reference only, is not compared and never breaks a tie.',
  promotion: 'never automatic',
});

/** Canonical hash of an object without one of its own fields (the field that stores the hash). */
async function hashWithout(obj, field) {
  const { [field]: _omit, ...rest } = obj;
  return sha256Hex(canonicalJson(rest));
}
export const candidateFileHash = (c) => hashWithout(c, 'candidateSha256');
export const arenaReportHash = (r) => hashWithout(r, 'reportSha256');

/**
 * Make an Arena candidate file from a netlist. Used for the shipped examples and tests. The file
 * carries a declared spec hash and declared hashes that the Arena will recompute and check.
 */
export async function makeArenaCandidate({ id, specSha256, netlistBytes, origin = null }) {
  if (!ID_RE.test(String(id))) throw new InputError(`candidate id '${id}' must be 1-64 characters: letters, digits, '.', '_' or '-'`);
  const c = {
    format: ARENA_CANDIDATE_FORMAT,
    id,
    stage: CANDIDATE_STAGE,
    onChain: false,
    tapedOut: false,
    spec: { sha256: specSha256 },
    netlist: {
      encoding: 'TAP-02 Draft records, NAND only (opcode 0x00)',
      nIn: POLICY.nIn, nOut: POLICY.nOut,
      gateCount: Math.floor(netlistBytes.length / 7),
      byteLength: netlistBytes.length,
      hex: bytesToHex(netlistBytes),
      sha256: await sha256Hex(netlistBytes),
    },
    origin,
  };
  c.candidateSha256 = await candidateFileHash(c);
  return c;
}

/** The two independent constructions the local compiler already has, as Arena candidate files. */
export async function builtinArenaCandidates(specSha256) {
  const out = [];
  for (const name of Object.keys(CONSTRUCTIONS).sort()) {
    const built = compileConstruction(name);
    out.push(await makeArenaCandidate({ id: name, specSha256, netlistBytes: built.bytes, origin: { compiler: `${COMPILER.name} ${COMPILER.version}`, construction: name } }));
  }
  return out;
}

/**
 * The single place where the Arena accepts a candidate's check result. Re-asserts, independently
 * of the checker, everything a pass needs. Anything missing or odd -> not accepted.
 */
export function arenaAccepts(check, { specBound } = {}) {
  const reasons = [];
  if (!check || typeof check !== 'object') return { accepted: false, reasons: ['no check result'] };
  if (check.passed !== true) reasons.push('the local check did not pass');
  if (check.status !== CHECK_STATUS.PASSED) reasons.push(`check status is ${check.status}, not ${CHECK_STATUS.PASSED}`);
  if (check.label !== PASS_LABEL) reasons.push('check label is not the local pass label');
  const cov = check.coverage ?? {};
  if (cov.checked !== TOTAL_PAIRS || cov.total !== TOTAL_PAIRS) reasons.push(`coverage is ${cov.checked ?? 0}/${cov.total ?? 0}, not exactly ${TOTAL_PAIRS}/${TOTAL_PAIRS}`);
  if (!Array.isArray(check.mismatches) || check.mismatches.length || check.mismatchCount !== 0) reasons.push('mismatches were recorded');
  if (!Array.isArray(check.errors) || check.errors.length) reasons.push('errors were recorded');
  const w = Array.isArray(check.witnesses) ? check.witnesses : [];
  for (const need of ['reference', 'tap02-simulator', 'declared-spec']) if (!w.includes(need)) reasons.push(`witness '${need}' is missing`);
  if (specBound !== true) reasons.push('the candidate is not bound to the Arena spec hash');
  return { accepted: reasons.length === 0, reasons };
}

function failedEntry(id, sourceFormat, reasons, extra = {}) {
  return {
    id, sourceFormat, status: CANDIDATE_STATUS.FAILED, passed: false,
    declaredSpecSha256: null, netlistSha256: null, candidateSha256: null,
    check: { status: CHECK_STATUS.FAILED, label: 'LOCAL CHECK FAILED — NOT VERIFIED', coverage: `0/${TOTAL_PAIRS}`, exhaustive: false, witnesses: [], mismatchCount: 0, counterexamples: [] },
    reasons: reasons.slice(0, MAX_LISTED),
    metrics: null,
    metricsNote: 'Not reported: the candidate did not pass the full local check.',
    ...extra,
  };
}

function summariseCheck(r) {
  const exhaustive = r.coverage?.checked === TOTAL_PAIRS && r.coverage?.total === TOTAL_PAIRS;
  return {
    status: r.status,
    label: r.label,
    coverage: `${r.coverage?.checked ?? 0}/${r.coverage?.total ?? TOTAL_PAIRS}`,
    exhaustive,
    witnesses: [...(r.witnesses ?? [])],
    mismatchCount: r.mismatchCount ?? 0,
    counterexamples: (r.mismatches ?? []).slice(0, MAX_LISTED).map((m) => ({ amount: m.amount, cap: m.cap, expectedAllow: m.expectedAllow, actualAllow: m.actualAllow, witness: m.witness })),
  };
}

const UNREADABLE_FORMAT = 'tapemind-unreadable-candidate';
/** Placeholder for a candidate file that could not be read or parsed, so the Arena fails closed with a report. */
export function unreadableCandidate(id, error) { return { format: UNREADABLE_FORMAT, id, error: String(error) }; }

/** Evaluate one candidate file against the Arena spec. Never throws: problems become a failed entry. */
async function evaluateOne(file, ctx) {
  const fallbackId = `candidate-${ctx.index + 1}`;
  if (!file || typeof file !== 'object' || Array.isArray(file)) return failedEntry(fallbackId, 'unknown', ['candidate is not a JSON object']);
  if (file.format === UNREADABLE_FORMAT) return failedEntry(ID_RE.test(String(file.id)) ? file.id : fallbackId, 'unreadable', [`candidate file could not be read as JSON: ${String(file.error).slice(0, 200)}`]);
  try {
    if (file.format === ARENA_CANDIDATE_FORMAT) return await evaluateArenaCandidate(file, ctx);
    if (isCandidateArtifact(file)) return await evaluateLocalArtifact(file, ctx);
    return failedEntry(ID_RE.test(String(file.id)) ? file.id : fallbackId, String(file.format ?? 'unknown').slice(0, 64), [`unsupported candidate format '${String(file.format).slice(0, 64)}'; expected ${ARENA_CANDIDATE_FORMAT} or ${CANDIDATE_FORMAT}. Live and mock verification reports are not candidates.`]);
  } catch (e) {
    return failedEntry(ID_RE.test(String(file.id)) ? file.id : fallbackId, String(file.format ?? 'unknown').slice(0, 64), [`malformed candidate: ${e.message}`]);
  }
}

async function evaluateArenaCandidate(c, { spec, specSha256, checkFn, index }) {
  const reasons = [];
  const id = ID_RE.test(String(c.id)) ? c.id : `candidate-${index + 1}`;
  if (!ID_RE.test(String(c.id))) reasons.push('candidate id is missing or invalid');
  if (c.onChain !== false || c.tapedOut !== false) reasons.push('candidate claims an on-chain or taped-out state; an Arena candidate never has one');
  if (c.stage !== CANDIDATE_STAGE) reasons.push(`candidate stage must be '${CANDIDATE_STAGE}'`);
  const recomputed = await candidateFileHash(c);
  if (c.candidateSha256 !== recomputed) reasons.push(`candidate hash mismatch: declared ${c.candidateSha256}, recomputed ${recomputed}`);
  const declaredSpec = c.spec?.sha256 ?? null;
  const specBound = declaredSpec === specSha256;
  if (!specBound) reasons.push(`spec mismatch: candidate declared spec hash ${declaredSpec}, Arena spec hash is ${specSha256}`);
  const n = c.netlist ?? {};
  if (n.nIn !== POLICY.nIn || n.nOut !== POLICY.nOut) reasons.push(`netlist shape must be nIn ${POLICY.nIn}, nOut ${POLICY.nOut}`);
  let bytes = null;
  try { bytes = hexToBytes(String(n.hex ?? ''), { maxBytes: 64 * 1024 }); } catch (e) { reasons.push(`netlist hex: ${e.message}`); }
  const base = { id, sourceFormat: ARENA_CANDIDATE_FORMAT, declaredSpecSha256: declaredSpec, candidateSha256: recomputed };
  if (!bytes) return failedEntry(id, ARENA_CANDIDATE_FORMAT, reasons, base);
  const r = await checkFn({ netlistBytes: bytes, spec, declaredNetlistSha256: n.sha256 ?? '(missing)', declaredSpecSha256: declaredSpec ?? '(missing)' });
  if (r.gateCount !== null && r.gateCount !== undefined && n.gateCount !== r.gateCount) reasons.push(`gate count mismatch: declared ${n.gateCount}, recomputed ${r.gateCount}`);
  if (n.byteLength !== bytes.length) reasons.push(`byte length mismatch: declared ${n.byteLength}, recomputed ${bytes.length}`);
  return finishEntry({ ...base, netlistSha256: r.netlistSha256 ?? null }, r, reasons, bytes, specBound);
}

async function evaluateLocalArtifact(a, { spec, specSha256, checkFn, index }) {
  const reasons = [];
  const selected = a.selection?.selected;
  const id = ID_RE.test(`local-candidate.${selected}`) ? `local-candidate.${selected}` : `candidate-${index + 1}`;
  // The artifact's own full re-check (artifact hash, its embedded spec, netlist hash, 256 pairs).
  const own = await recheckArtifact(a);
  if (own.status !== CHECK_STATUS.PASSED) reasons.push(...own.reasons.map((x) => `artifact re-check: ${x}`), ...own.errors.slice(0, 5).map((x) => `artifact re-check: ${x}`));
  const declaredSpec = a.spec?.sha256 ?? null;
  const specBound = declaredSpec === specSha256 && own.specSha256 === specSha256;
  if (!specBound) reasons.push(`spec mismatch: artifact declared spec hash ${declaredSpec} (its embedded spec recomputes to ${own.specSha256}), Arena spec hash is ${specSha256}`);
  let bytes = null;
  try { bytes = hexToBytes(String(a.netlist?.hex ?? ''), { maxBytes: 64 * 1024 }); } catch (e) { reasons.push(`netlist hex: ${e.message}`); }
  const base = { id, sourceFormat: CANDIDATE_FORMAT, declaredSpecSha256: declaredSpec, candidateSha256: (await hashWithout(a, 'artifactSha256')) };
  if (a.artifactSha256 !== base.candidateSha256) reasons.push(`artifact hash mismatch: declared ${a.artifactSha256}, recomputed ${base.candidateSha256}`);
  if (!bytes) return failedEntry(id, CANDIDATE_FORMAT, reasons, base);
  // And the Arena's own check against the Arena spec (not the spec embedded in the artifact).
  const r = await checkFn({ netlistBytes: bytes, spec, declaredNetlistSha256: a.netlist?.sha256 ?? '(missing)', declaredSpecSha256: declaredSpec ?? '(missing)' });
  return finishEntry({ ...base, netlistSha256: r.netlistSha256 ?? null }, r, reasons, bytes, specBound);
}

function finishEntry(base, r, reasons, bytes, specBound) {
  const acc = arenaAccepts(r, { specBound });
  const allReasons = [...reasons, ...(acc.accepted ? [] : acc.reasons), ...(r.reasons ?? []), ...(r.errors ?? []).slice(0, 10)];
  const passed = acc.accepted && reasons.length === 0;
  const entry = {
    ...base,
    status: passed ? CANDIDATE_STATUS.PASSED : CANDIDATE_STATUS.FAILED,
    passed,
    check: summariseCheck(r),
    reasons: passed ? [] : [...new Set(allReasons)].slice(0, MAX_LISTED),
    metrics: null,
    metricsNote: 'Not reported: the candidate did not pass the full local check.',
  };
  if (passed) {
    // Measured again here, from the validated bytes, by the Arena itself. A failure fails closed.
    let m = null;
    try { m = measureNetlist(bytes, POLICY.nIn, POLICY.nOut); } catch (e) { return failWithReason(entry, `${LOGIC_DEPTH_LABEL} could not be computed: ${e.message}`); }
    if (m.nandCount !== r.gateCount) return failWithReason(entry, `NAND count mismatch: checker reported ${r.gateCount}, Arena decoded ${m.nandCount}`);
    if (bytes.length !== 7 * m.nandCount) return failWithReason(entry, `netlist is ${bytes.length} bytes, not 7 x ${m.nandCount} NAND records`);
    entry.metrics = { kind: 'local-structural', nandCount: m.nandCount, logicDepth: m.logicDepth, netlistBytes: bytes.length };
    entry.metricsNote = METRICS_LABEL;
  }
  return entry;
}

function failWithReason(entry, reason) {
  return { ...entry, status: CANDIDATE_STATUS.FAILED, passed: false, reasons: [reason], metrics: null, metricsNote: 'Not reported: the Arena could not measure the netlist.' };
}

const byId = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
const point = (e) => [e.metrics.nandCount, e.metrics.logicDepth];
const samePoint = (x, y) => x.metrics.nandCount === y.metrics.nandCount && x.metrics.logicDepth === y.metrics.logicDepth;
/** x dominates y: no worse on NAND count and on logic depth, and strictly better on at least one. */
export function dominates(x, y) {
  const [n1, d1] = point(x); const [n2, d2] = point(y);
  return n1 <= n2 && d1 <= d2 && (n1 < n2 || d1 < d2);
}
const lowestOf = (entries, key) => {
  const value = Math.min(...entries.map((e) => e.metrics[key]));
  return { value, candidates: entries.filter((e) => e.metrics[key] === value).map((e) => e.id).sort(byId) };
};

/**
 * Compare passing candidates on NAND count and NAND logic depth by Pareto dominance. Only called
 * when every submitted candidate passed. No weighted score; no single winner when metrics trade off.
 */
export function compareCosts(entries) {
  const rows = entries.map((e) => ({
    id: e.id,
    nandCount: e.metrics.nandCount,
    logicDepth: e.metrics.logicDepth,
    dominatedBy: entries.filter((o) => o !== e && dominates(o, e)).map((o) => o.id).sort(byId),
  })).map((r) => ({ ...r, paretoOptimal: r.dominatedBy.length === 0 }));
  const front = entries.filter((e, i) => rows[i].paretoOptimal);
  const frontSorted = front.slice().sort((x, y) => x.metrics.nandCount - y.metrics.nandCount || x.metrics.logicDepth - y.metrics.logicDepth || byId(x.id, y.id));
  const points = frontSorted.filter((e, i) => i === 0 || !samePoint(e, frontSorted[i - 1])).length;
  const base = {
    semantics: COMPARISON_SEMANTICS,
    dimensions: [...COMPARISON_DIMENSIONS],
    paretoFront: frontSorted.map((e) => e.id),
    dominantCandidate: null,
    tiedCandidates: [],
    lowestNandCount: lowestOf(entries, 'nandCount'),
    lowestLogicDepth: lowestOf(entries, 'logicDepth'),
    candidates: rows,
  };
  if (points > 1) {
    return { ...base, outcome: OUTCOME.TRADE_OFF, note: `No overall winner: the Pareto front holds ${points} different (NAND count, ${LOGIC_DEPTH_LABEL}) points, so the two metrics trade off. Choosing between them is a human decision. No weighted score is computed, nothing is selected and nothing is promoted.` };
  }
  if (front.length > 1) {
    return { ...base, outcome: OUTCOME.TIE, tiedCandidates: frontSorted.map((e) => e.id), note: `${front.length} candidates tie: the same NAND count and the same ${LOGIC_DEPTH_LABEL}, and no other candidate is better on either. No winner is chosen and nothing is promoted.` };
  }
  const only = frontSorted[0].id;
  return { ...base, outcome: OUTCOME.DOMINATES, dominantCandidate: only, note: `${only} dominates every other candidate: no worse on NAND count or ${LOGIC_DEPTH_LABEL}, and better on at least one, than each of them. This is advisory only: it is not selected, approved or promoted.` };
}

/** The comparison block of a failed-closed report. */
export function notComparedBlock() {
  return {
    outcome: OUTCOME.NOT_COMPARED,
    semantics: COMPARISON_SEMANTICS,
    dimensions: [...COMPARISON_DIMENSIONS],
    paretoFront: [],
    dominantCandidate: null,
    tiedCandidates: [],
    lowestNandCount: null,
    lowestLogicDepth: null,
    candidates: [],
    note: 'No comparison outcome: the Arena failed closed. Candidates are compared only when every submitted candidate passes the full local check.',
  };
}

/**
 * Run the Arena. `specInput` is required (text or object). `candidates` is an array of parsed
 * candidate files (Arena candidate files or local candidate artifacts). `checkFn` exists only so
 * tests can show that a checker reporting a partial sweep still cannot pass the Arena.
 */
export async function runArena(specInput, candidates, { checkFn = checkCandidate } = {}) {
  const errors = [];
  let spec = null; let specSha256 = null;
  if (specInput === undefined || specInput === null || specInput === '') errors.push('an explicit spec is required');
  else {
    try {
      spec = normalizeSpec(specInput).spec;
      assertPolicySpec(spec);
      specSha256 = await specHash(spec);
    } catch (e) { errors.push(`spec: ${e.message}`); spec = null; specSha256 = null; }
  }
  if (!Array.isArray(candidates)) errors.push('candidates must be a list');
  const list = Array.isArray(candidates) ? candidates : [];
  if (list.length < MIN_CANDIDATES) errors.push(`at least ${MIN_CANDIDATES} candidates are needed for a comparison; got ${list.length}`);
  if (list.length > MAX_CANDIDATES) errors.push(`at most ${MAX_CANDIDATES} candidates are supported; got ${list.length}`);

  let entries = [];
  if (spec && list.length <= MAX_CANDIDATES) {
    for (let i = 0; i < list.length; i++) entries.push(await evaluateOne(list[i], { spec, specSha256, checkFn, index: i }));
  }
  const ids = entries.map((e) => e.id);
  const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  if (dup.length) {
    errors.push(`duplicate candidate id(s): ${dup.join(', ')}; ids must be unique`);
    entries = entries.map((e) => (dup.includes(e.id) && e.passed ? { ...e, passed: false, status: CANDIDATE_STATUS.FAILED, metrics: null, metricsNote: 'Not reported: duplicate candidate id.', reasons: ['duplicate candidate id'] } : e));
  }
  entries.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : (x.candidateSha256 ?? '') < (y.candidateSha256 ?? '') ? -1 : 1));

  const failed = entries.filter((e) => !e.passed);
  if (failed.length) errors.push(`${failed.length} of ${entries.length} candidate(s) failed closed: ${failed.map((e) => e.id).join(', ')}`);
  const complete = errors.length === 0 && entries.length >= MIN_CANDIDATES && entries.every((e) => e.passed);
  const comparison = complete
    ? compareCosts(entries)
    : notComparedBlock();
  // Identical netlists submitted under different ids are noted (they are trivially a tie).
  const byHash = new Map();
  for (const e of entries) if (e.passed) byHash.set(e.netlistSha256, [...(byHash.get(e.netlistSha256) ?? []), e.id]);
  const identicalNetlists = [...byHash.values()].filter((g) => g.length > 1);

  const status = complete ? ARENA_STATUS.COMPLETE : ARENA_STATUS.FAILED;
  const report = {
    format: ARENA_REPORT_FORMAT,
    stage: ARENA_STAGE,
    advisoryOnly: true,
    onChain: false,
    tapedOut: false,
    promoted: false,
    selected: null,
    networkAccess: 'none',
    arena: { name: 'tapemind-local-arena', version: ARENA_VERSION },
    comparisonSemantics: COMPARISON_SEMANTICS,
    status,
    label: ARENA_LABELS[status],
    errors: errors.slice(0, MAX_LISTED),
    spec: spec ? { name: spec.name ?? null, sha256: specSha256, policy: POLICY.id, document: spec } : null,
    coverageRequired: `${TOTAL_PAIRS}/${TOTAL_PAIRS} (every amount 0-15 x cap 0-15)`,
    rules: { ...ARENA_RULES },
    metricsLabel: METRICS_LABEL,
    candidates: entries,
    comparison,
    identicalNetlists,
    limitations: [...LIMITATIONS],
    reproduce: 'node bin/tapemind.js arena --spec <spec.json> <candidate.json> <candidate.json> [...]',
  };
  report.reportSha256 = await arenaReportHash(report);
  return report;
}

export function arenaJson(r) { return JSON.stringify(r, null, 2) + '\n'; }

export function renderArenaText(r) {
  const L = [];
  const hr = '-'.repeat(72);
  L.push(hr, `TapeMind Arena — ${r.stage}`, hr);
  L.push(`Result: ${r.label}`);
  L.push('Advisory evidence only. Nothing is selected, promoted, rewritten, taped out or deployed. No network was used.');
  L.push('', 'Spec');
  if (r.spec) L.push(`  ${r.spec.name}  sha256 ${r.spec.sha256}`, `  Policy: ${r.spec.policy}; required coverage ${r.coverageRequired}`);
  else L.push('  none accepted');
  L.push('', 'Candidates (sorted by id; correctness checked first)');
  for (const e of r.candidates) {
    L.push(`  ${e.id}`);
    L.push(`    outcome:   ${e.status}  (${e.check.label})`);
    L.push(`    coverage:  ${e.check.coverage}${e.check.exhaustive ? ' exhaustive' : ' NOT exhaustive'}; witnesses: ${e.check.witnesses.join(', ') || 'none'}`);
    L.push(`    source:    ${e.sourceFormat}`);
    L.push(`    hashes:    candidate ${e.candidateSha256 ?? '-'}`);
    L.push(`               netlist   ${e.netlistSha256 ?? '-'}`);
    L.push(`               spec      ${e.declaredSpecSha256 ?? '-'} (declared)`);
    if (e.metrics) L.push(`    local structural metrics: ${e.metrics.nandCount} NAND, ${LOGIC_DEPTH_LABEL} ${e.metrics.logicDepth}; ${e.metrics.netlistBytes} bytes (= 7 x NAND, reference only)`);
    else L.push('    local structural metrics: not reported (did not pass)');
    for (const x of e.reasons.slice(0, 8)) L.push(`    - ${x}`);
    for (const m of e.check.counterexamples.slice(0, 5)) L.push(`    counterexample: amount=${m.amount} cap=${m.cap} expected allow=${m.expectedAllow} actual allow=${m.actualAllow} (${m.witness})`);
  }
  L.push('', `Comparison: ${r.comparison.outcome}  (${r.comparison.semantics}: Pareto dominance on NAND count and ${LOGIC_DEPTH_LABEL}; no weighted score)`);
  for (const x of r.comparison.candidates) L.push(`  ${x.id.padEnd(30)} ${String(x.nandCount).padStart(3)} NAND  depth ${String(x.logicDepth).padStart(2)}  ${x.paretoOptimal ? 'on the Pareto front' : `dominated by ${x.dominatedBy.join(', ')}`}`);
  L.push(`  ${r.comparison.note}`);
  if (r.identicalNetlists.length) L.push(`  Identical netlists submitted under different ids: ${r.identicalNetlists.map((g) => g.join(' = ')).join('; ')}`);
  L.push(`  ${r.metricsLabel}`);
  if (r.errors.length) { L.push('', 'Why it failed closed:'); for (const x of r.errors) L.push(`  - ${x}`); }
  L.push('', 'Limitations');
  for (const s of r.limitations) L.push(`  - ${s}`);
  L.push('', `Promotion: ${r.rules.promotion}. Report sha256 ${r.reportSha256}`, hr, '');
  return L.join('\n');
}

