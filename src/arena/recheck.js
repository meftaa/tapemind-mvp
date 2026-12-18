// Offline re-check of a saved Arena report. LOCAL ONLY — NOT TAPED OUT.
//
// What it does, trusting nothing the saved report says about itself:
//   1. Parse the saved report and check its shape (malformed -> fail closed).
//   2. Recompute the saved report's own self-hash (reportSha256) and compare it.
//   3. Rerun the Arena from scratch (src/arena/arena.js runArena) on the spec and candidate files
//      that the caller supplies explicitly. The saved report's own spec, candidates, statuses,
//      metrics and outcome are never used as inputs.
//   4. Compare the saved report with the newly generated one in canonical JSON (keys sorted, no
//      insignificant whitespace). Every value must be equal, reportSha256 included.
//
// Whitespace rule: formatting outside JSON strings (indentation, line breaks, spaces between
// tokens) and the order of object keys are ignored, because both reports are compared as canonical
// JSON. Any change to a value, including whitespace inside a string value, is a mismatch.
//
// Scope: this is a consistency and reproducibility check against the supplied files. It is not
// authentication, not tamper-proof storage and not proof of where the inputs came from. If the
// report and its supplied inputs are both replaced by a consistent set, the re-check passes and
// cannot tell which version was the original.
//
// Versions: this re-check supports only the current Arena report format (tapemind-arena-report/2,
// Arena 0.2.0, comparison semantics tapemind-arena-comparison/2: Pareto dominance on NAND count and
// NAND logic depth). An older saved report (tapemind-arena-report/1, which ranked by NAND count and
// then byte length and has no logic depth) is refused with a clear message and a nonzero exit; it
// is never treated as current. Regenerate it with the current Arena from the same inputs instead.
//
// No network, no RPC, no wallet, no keys, no signing, no transactions, no clock, no randomness.
// It never selects, promotes, rewrites, tapes out or deploys anything.

import { canonicalJson } from '../core/hex.js';
import { runArena, arenaReportHash, ARENA_REPORT_FORMAT, ARENA_STAGE, ARENA_STATUS, ARENA_VERSION, COMPARISON_SEMANTICS, LEGACY_REPORT_FORMATS } from './arena.js';

export const RECHECK_FORMAT = 'tapemind-arena-recheck/2';
const HASH_RE = /^0x[0-9a-f]{64}$/;
const MAX_DIFFS = 20;
const MAX_VALUE = 160;

export const RECHECK_STATUS = Object.freeze({
  REPRODUCED: 'ARENA_REPORT_REPRODUCED',
  REPRODUCED_FAILED_CLOSED: 'ARENA_REPORT_REPRODUCED_FAILED_CLOSED',
  FAILED: 'ARENA_RECHECK_FAILED',
});
export const RECHECK_LABELS = Object.freeze({
  [RECHECK_STATUS.REPRODUCED]: 'SAVED ARENA REPORT REPRODUCED FROM THE SUPPLIED FILES — CONSISTENCY CHECK ONLY — NOT ON-CHAIN',
  [RECHECK_STATUS.REPRODUCED_FAILED_CLOSED]: 'SAVED ARENA REPORT REPRODUCED, BUT IT RECORDS A FAILED-CLOSED ARENA — NO COMPARISON RESULT',
  [RECHECK_STATUS.FAILED]: 'ARENA REPORT RE-CHECK FAILED CLOSED — THE SAVED REPORT DOES NOT MATCH THE SUPPLIED FILES',
});

export const RECHECK_COMPARISON = 'Canonical JSON: object keys sorted, no insignificant whitespace. Formatting outside JSON strings and key order are ignored; every value must be equal, reportSha256 included. Whitespace inside a string value is part of the value.';

export const RECHECK_SCOPE = Object.freeze([
  'Consistency and reproducibility check only: it shows whether the saved report is exactly what the Arena produces today from the supplied spec and candidate files.',
  'It is not authentication, not a signature and not tamper-proof storage. The report\'s self-hash only detects edits that did not also recompute the hash.',
  'It does not prove where the spec or candidate files came from. If the report and its supplied inputs are both replaced by a consistent set, the re-check passes and cannot establish which version was the original.',
  'A reproduced report is still advisory evidence only. It does not prove that the specification is appropriate, protect a wallet, establish on-chain behaviour or make any candidate fit for real-world use.',
]);

const short = (v) => {
  let s;
  try { s = v === undefined ? '(absent)' : JSON.stringify(v); } catch { s = String(v); }
  return s.length > MAX_VALUE ? `${s.slice(0, MAX_VALUE - 1)}…` : s;
};
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Differences between two parsed JSON values, in canonical order (object keys sorted, arrays by
 * index). Each difference has a path such as candidates[0].metrics.nandCount. Stops after `limit`.
 */
export function diffJson(saved, reproduced, limit = MAX_DIFFS) {
  const out = [];
  let count = 0;
  const walk = (a, b, path) => {
    if (kind(a) !== kind(b)) { count++; if (out.length < limit) out.push({ path: path || '(root)', saved: short(a), reproduced: short(b) }); return; }
    if (Array.isArray(a)) {
      const n = Math.max(a.length, b.length);
      for (let i = 0; i < n; i++) walk(a[i], b[i], `${path}[${i}]`);
      return;
    }
    if (isPlainObject(a)) {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
      for (const k of keys) walk(a[k], b[k], path ? `${path}.${k}` : k);
      return;
    }
    if (!Object.is(a, b)) { count++; if (out.length < limit) out.push({ path: path || '(root)', saved: short(a), reproduced: short(b) }); }
  };
  walk(saved, reproduced, '');
  return { differences: out, count };
}

function parseSaved(input) {
  if (typeof input === 'string') {
    try { return { report: JSON.parse(input) }; } catch (e) { return { error: `the saved report is not valid JSON: ${e.message}` }; }
  }
  return { report: input };
}

/** Shape checks on the saved report. Only what is needed to compare it; nothing here is trusted. */
function shapeProblems(r) {
  if (!isPlainObject(r)) return ['the saved report is not a JSON object'];
  const p = [];
  if (typeof r.format === 'string' && Object.hasOwn(LEGACY_REPORT_FORMATS, r.format)) {
    p.push(`the saved report uses the older format '${r.format}' (${LEGACY_REPORT_FORMATS[r.format]}). This re-check supports only '${ARENA_REPORT_FORMAT}' (Arena ${ARENA_VERSION}, comparison semantics ${COMPARISON_SEMANTICS}) and never treats an older report as current. Regenerate the report with the current Arena from the same spec and candidate files.`);
  } else if (r.format !== ARENA_REPORT_FORMAT) {
    p.push(`the saved report format is ${short(r.format)}, not '${ARENA_REPORT_FORMAT}'. Live, mock, candidate and re-check reports are not Arena reports.`);
  } else if (r.comparisonSemantics !== COMPARISON_SEMANTICS) {
    p.push(`the saved report declares comparison semantics ${short(r.comparisonSemantics)}, not '${COMPARISON_SEMANTICS}'`);
  }
  if (typeof r.reportSha256 !== 'string' || !HASH_RE.test(r.reportSha256)) p.push('the saved report has no valid reportSha256 (0x followed by 64 lowercase hex digits)');
  if (!Array.isArray(r.candidates)) p.push('the saved report has no candidates list');
  return p;
}

const candidateKey = (e) => `${isPlainObject(e) ? e.id : '?'} (${isPlainObject(e) ? e.candidateSha256 ?? 'no hash' : 'not an object'})`;

/**
 * Re-check a saved Arena report against an explicitly supplied spec and candidate files.
 * `savedInput` is the report's JSON text (preferred) or a parsed object. `specInput` and
 * `candidates` are exactly what runArena takes. `checkFn` exists only for tests. Never throws.
 */
export async function recheckArenaReport(savedInput, specInput, candidates, { checkFn } = {}) {
  const problems = [];
  const { report: saved, error } = parseSaved(savedInput);
  if (error) problems.push(error);
  const shape = error ? [] : shapeProblems(saved);
  problems.push(...shape);

  // 2. The saved report's own self-hash.
  let recomputedSelfHash = null;
  if (!error && isPlainObject(saved)) {
    try { recomputedSelfHash = await arenaReportHash(saved); } catch (e) { problems.push(`the saved report cannot be hashed: ${e.message}`); }
  }
  const declaredHash = isPlainObject(saved) && typeof saved.reportSha256 === 'string' ? saved.reportSha256 : null;
  const selfHashValid = recomputedSelfHash !== null && declaredHash === recomputedSelfHash;
  if (recomputedSelfHash !== null && declaredHash !== null && !selfHashValid) problems.push(`hash error: the saved report declares reportSha256 ${declaredHash}, but its content hashes to ${recomputedSelfHash}`);

  // 3. Rerun the Arena from the supplied inputs only.
  let fresh = null;
  try { fresh = await runArena(specInput, candidates, checkFn ? { checkFn } : {}); } catch (e) { problems.push(`the Arena could not be rerun: ${e.message}`); }

  // 4. Compare. Clear explanations first, then the field-by-field differences.
  let diff = { differences: [], count: 0 };
  let canonicalMatch = false;
  if (fresh && !error && isPlainObject(saved)) {
    try { canonicalMatch = canonicalJson(saved) === canonicalJson(fresh); } catch (e) { problems.push(`the saved report cannot be put in canonical form: ${e.message}`); }
    if (!canonicalMatch) {
      diff = diffJson(saved, fresh);
      const sv = saved.arena?.version;
      if (sv !== ARENA_VERSION) problems.push(`the saved report was made by Arena version ${short(sv)}; this is version ${ARENA_VERSION}`);
      const sSpec = saved.spec?.sha256 ?? null;
      const fSpec = fresh.spec?.sha256 ?? null;
      if (sSpec !== fSpec) problems.push(`spec mismatch: the saved report records spec hash ${short(sSpec)}; the supplied spec gives ${short(fSpec)}`);
      if (Array.isArray(saved.candidates)) {
        const s = saved.candidates.map(candidateKey).sort();
        const f = fresh.candidates.map(candidateKey).sort();
        const missing = s.filter((x) => !f.includes(x));
        const extra = f.filter((x) => !s.includes(x));
        if (missing.length || extra.length) {
          problems.push(`candidate mismatch: the saved report lists ${s.length} candidate(s), the supplied files give ${f.length}.`
            + (missing.length ? ` In the saved report but not reproduced: ${missing.join(', ')}.` : '')
            + (extra.length ? ` Reproduced but not in the saved report: ${extra.join(', ')}.` : ''));
        }
      }
      if (saved.status !== fresh.status) problems.push(`status mismatch: the saved report says ${short(saved.status)}; rerunning the Arena gives ${fresh.status}`);
      const first = diff.differences[0];
      problems.push(`content mismatch: ${diff.count} field(s) differ from the reproduced report${first ? `; first difference at ${first.path}: saved ${first.saved}, reproduced ${first.reproduced}` : ''}`);
    }
  }
  if (!fresh) problems.push('no reproduced report to compare with');

  const reproduced = problems.length === 0 && canonicalMatch && selfHashValid;
  const status = !reproduced ? RECHECK_STATUS.FAILED
    : fresh.status === ARENA_STATUS.COMPLETE ? RECHECK_STATUS.REPRODUCED : RECHECK_STATUS.REPRODUCED_FAILED_CLOSED;
  return {
    format: RECHECK_FORMAT,
    stage: ARENA_STAGE,
    advisoryOnly: true,
    onChain: false,
    tapedOut: false,
    promoted: false,
    selected: null,
    networkAccess: 'none',
    supportedReportFormat: ARENA_REPORT_FORMAT,
    supportedComparisonSemantics: COMPARISON_SEMANTICS,
    status,
    label: RECHECK_LABELS[status],
    matches: reproduced,
    comparison: RECHECK_COMPARISON,
    saved: {
      format: isPlainObject(saved) ? short(saved.format) : null,
      olderFormat: isPlainObject(saved) && typeof saved.format === 'string' && Object.hasOwn(LEGACY_REPORT_FORMATS, saved.format),
      status: isPlainObject(saved) ? short(saved.status) : null,
      declaredReportSha256: declaredHash,
      recomputedSelfHash,
      selfHashValid,
    },
    reproduced: fresh ? { status: fresh.status, reportSha256: fresh.reportSha256, specSha256: fresh.spec?.sha256 ?? null, candidates: fresh.candidates.map((e) => ({ id: e.id, candidateSha256: e.candidateSha256, status: e.status })) } : null,
    problems: problems.slice(0, MAX_DIFFS),
    differenceCount: diff.count,
    differences: diff.differences,
    scope: [...RECHECK_SCOPE],
  };
}

export function recheckJson(r) { return JSON.stringify(r, null, 2) + '\n'; }

export function renderRecheckText(r) {
  const L = [];
  const hr = '-'.repeat(72);
  L.push(hr, `TapeMind Arena report re-check — ${r.stage}`, hr);
  L.push(`Result: ${r.label}`);
  L.push('No network was used. Nothing is selected, promoted, rewritten, taped out or deployed.');
  L.push('', 'Saved report');
  L.push(`  format ${r.saved.format ?? '-'}${r.saved.olderFormat ? ' (OLDER FORMAT — not treated as current)' : ''}; status ${r.saved.status ?? '-'}`);
  L.push(`  this re-check supports ${r.supportedReportFormat} with ${r.supportedComparisonSemantics}`);
  L.push(`  declared reportSha256   ${r.saved.declaredReportSha256 ?? '-'}`);
  L.push(`  recomputed self-hash    ${r.saved.recomputedSelfHash ?? '-'} (${r.saved.selfHashValid ? 'matches' : 'DOES NOT MATCH'})`);
  L.push('', 'Reproduced from the supplied files');
  if (r.reproduced) {
    L.push(`  status ${r.reproduced.status}; reportSha256 ${r.reproduced.reportSha256}`);
    L.push(`  spec   ${r.reproduced.specSha256 ?? 'none accepted'}`);
    for (const c of r.reproduced.candidates) L.push(`  ${c.id}: ${c.status} (candidate ${c.candidateSha256 ?? '-'})`);
  } else L.push('  nothing reproduced');
  L.push('', `Comparison: ${r.comparison}`);
  if (r.problems.length) { L.push('', 'Why it failed closed:'); for (const p of r.problems) L.push(`  - ${p}`); }
  if (r.differences.length) {
    L.push('', `Differences (${r.differenceCount}; first ${r.differences.length} shown, canonical order):`);
    for (const d of r.differences) L.push(`  ${d.path}: saved ${d.saved} | reproduced ${d.reproduced}`);
  }
  if (r.status === RECHECK_STATUS.REPRODUCED_FAILED_CLOSED) L.push('', 'The saved report matches, but the Arena it records failed closed, so there is no comparison result to rely on.');
  L.push('', 'Scope');
  for (const s of r.scope) L.push(`  - ${s}`);
  L.push(hr, '');
  return L.join('\n');
}
