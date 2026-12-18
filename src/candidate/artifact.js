// Local candidate artifact: build, hash, render, re-check.
// The artifact has its own format ("tapemind-local-candidate/1"), never "tapemind-report/1", and
// carries no chain, block, processor or circuit ID, so it cannot be mistaken for a live report.
// It contains no timestamp: the same spec and compiler version give a byte-identical artifact.

import { bytesToHex, canonicalJson, hexToBytes, InputError, sha256Hex } from '../core/hex.js';
import { normalizeSpec, specHash } from '../core/spec.js';
import { POLICY, SCOPE_LIMITS, DOMAIN_LIMIT, assertPolicySpec } from './policy.js';
import { COMPILER, CONSTRUCTIONS, compileConstruction } from './compiler.js';
import { checkCandidate, decideStatus, CHECK_STATUS, PASS_LABEL, PASS_BADGE, FAIL_LABEL } from './check.js';

export const CANDIDATE_FORMAT = 'tapemind-local-candidate/1';
export const STAGE_LABEL = 'LOCAL CANDIDATE — NOT TAPED OUT';
export const NOT_ONCHAIN = 'Not evaluated on any chain. Not taped out. Not deployed. Not audited. Not a live verification report.';

export const LIFECYCLE = Object.freeze([
  { id: 'generated_local_candidate', label: 'Generated local candidate' },
  { id: 'local_exhaustive_check_passed', label: 'Local exhaustive check passed (256/256)' },
  { id: 'live_onchain_verification', label: 'Live on-chain verification' },
  { id: 'taped_out_deployed', label: 'Taped out / deployed' },
]);

export const GUARDIAN_HANDOFF = Object.freeze({
  promotion: 'never automatic',
  note: 'A later Guardian/release-gate stage may read this artifact as one input. It must re-run `tapemind candidate --check` (or the same checks) itself, and it must not promote the candidate to tape-out or deployment on the strength of this file. Tape-out, on-chain registration and any live verification are separate, human-approved steps outside this tool.',
  requiredBeforeRelease: [
    'A person reviews the policy, its 0-15 domain and its scope limits.',
    'The circuit is taped out by its owner through TapeOut (not by TapeMind).',
    'A live read-only verification (`tapemind verify`) of the deployed circuit passes on-chain, and the deployed netlist hash equals this candidate\'s netlist hash.',
    'Wallet permissions and spending limits are enforced where funds actually move; this circuit enforces nothing by itself.',
  ],
});

function pinMap() {
  return {
    packing: 'TAP-02 §5 LSB-first: input pin i is bit (i mod 8) of input byte floor(i/8). With 8 inputs the packed input is one byte: amount + 16 * cap.',
    inputs: POLICY.inputNames.map((name, pin) => {
      const amount = POLICY.amountPins.indexOf(pin);
      const field = amount >= 0 ? 'amount' : 'cap';
      const bit = amount >= 0 ? amount : POLICY.capPins.indexOf(pin);
      return { pin, name, field, bit, weight: 2 ** bit };
    }),
    outputs: [{ pin: 0, name: 'allow', meaning: '1 = amount <= cap; 0 = amount > cap' }],
    outputPadding: 'One output byte; bit 0 is allow, bits 1-7 must be zero (checked on every combination).',
  };
}

function lifecycle(passed) {
  return LIFECYCLE.map((s) => ({ ...s, reached: s.id === 'generated_local_candidate' ? true : s.id === 'local_exhaustive_check_passed' ? passed : false }));
}

export async function artifactHash(a) {
  const { artifactSha256, ...rest } = a;
  return sha256Hex(canonicalJson(rest));
}

/**
 * Compile the policy spec into candidates, check every candidate exhaustively, and select the
 * smallest passing one. If ANY candidate fails, nothing is selected and the artifact fails.
 * `constructions` is replaceable for tests (to prove that a faulty generator cannot pass).
 */
export async function buildCandidate(specInput, { constructions = CONSTRUCTIONS } = {}) {
  const { spec } = normalizeSpec(specInput);
  assertPolicySpec(spec);
  const sSha = await specHash(spec);
  const names = Object.keys(constructions).sort();
  if (names.length === 0) throw new InputError('no candidate constructions');
  const candidates = [];
  for (const name of names) {
    let built = null; let check;
    try {
      built = compileConstruction(name, constructions[name]);
      const sha = await sha256Hex(built.bytes);
      check = await checkCandidate({ netlistBytes: built.bytes, ir: built, spec, declaredNetlistSha256: sha, declaredSpecSha256: sSha });
    } catch (e) {
      check = { ...decideStatus({ checked: 0, total: 256, mismatches: [], errors: [String(e.message)], structuralOk: false, hashesOk: false, witnesses: [] }), coverage: { checked: 0, total: 256 }, errors: [`generator failed: ${e.message}`], mismatches: [], mismatchCount: 0, witnesses: [] };
    }
    candidates.push({ name, built, check });
  }
  const allPassed = candidates.every((c) => c.check.passed);
  const pick = allPassed ? candidates.slice().sort((x, y) => x.built.gates.length - y.built.gates.length || (x.name < y.name ? -1 : 1))[0] : null;
  const failed = candidates.filter((c) => !c.check.passed);
  const check = pick
    ? { status: pick.check.status, label: pick.check.label, badge: PASS_BADGE, passed: true, reasons: [], coverage: pick.check.coverage, witnesses: pick.check.witnesses, mismatchCount: 0, mismatches: [], errors: [] }
    : {
      status: CHECK_STATUS.FAILED, label: FAIL_LABEL, badge: FAIL_LABEL, passed: false,
      reasons: [`${failed.length} of ${candidates.length} candidate construction(s) failed the local check; nothing was selected.`, ...failed.flatMap((c) => c.check.reasons.map((r) => `${c.name}: ${r}`))],
      coverage: failed[0]?.check.coverage ?? { checked: 0, total: 256 },
      witnesses: failed[0]?.check.witnesses ?? [],
      mismatchCount: failed.reduce((s, c) => s + (c.check.mismatchCount ?? 0), 0),
      mismatches: failed.flatMap((c) => (c.check.mismatches ?? []).map((m) => ({ construction: c.name, ...m }))).slice(0, 50),
      errors: failed.flatMap((c) => (c.check.errors ?? []).map((m) => `${c.name}: ${m}`)).slice(0, 50),
    };
  const artifact = {
    format: CANDIDATE_FORMAT,
    stage: STAGE_LABEL,
    onChain: false,
    tapedOut: false,
    liveVerification: null,
    networkAccess: 'none',
    notice: NOT_ONCHAIN,
    compiler: { ...COMPILER },
    policy: { id: POLICY.id, title: POLICY.title, rule: POLICY.rule, domain: DOMAIN_LIMIT, limitations: [...SCOPE_LIMITS] },
    spec: { name: spec.name, sha256: sSha, document: spec },
    pinMap: pinMap(),
    selection: {
      rule: 'Every construction is checked on all 256 inputs first. Only if all pass is the one with the fewest NAND gates selected (ties by name). If any fails, nothing is selected.',
      selected: pick ? pick.name : null,
      candidates: candidates.map((c) => ({ construction: c.name, gateCount: c.built ? c.built.gates.length : null, netlistSha256: c.check.netlistSha256 ?? null, status: c.check.status, coverage: `${c.check.coverage?.checked ?? 0}/${c.check.coverage?.total ?? 256}` })),
    },
    netlist: pick ? {
      encoding: 'TAP-02 Draft (2026-10-04) records, NAND only (opcode 0x00); no LATCH, no REF',
      nIn: POLICY.nIn, nOut: POLICY.nOut, nState: 0,
      gateCount: pick.built.gates.length,
      counts: { nand: pick.built.gates.length, latch: 0, ref: 0 },
      byteLength: pick.built.bytes.length,
      hex: bytesToHex(pick.built.bytes),
      sha256: pick.check.netlistSha256,
    } : null,
    check,
    lifecycle: lifecycle(Boolean(pick)),
    guardian: GUARDIAN_HANDOFF,
    reproduce: 'node bin/tapemind.js candidate --spec examples/specs/spend-cap.json --out candidate.json',
  };
  artifact.artifactSha256 = await artifactHash(artifact);
  return artifact;
}

export function candidateJson(a) { return JSON.stringify(a, null, 2) + '\n'; }

export function isCandidateArtifact(obj) { return Boolean(obj && typeof obj === 'object' && obj.format === CANDIDATE_FORMAT); }

/**
 * Re-check an artifact read from disk, trusting nothing in it: the artifact hash, the spec hash,
 * the netlist hash and the full 256-combination check are all recomputed.
 */
export async function recheckArtifact(obj) {
  const errors = [];
  if (!isCandidateArtifact(obj)) {
    const why = `not a local candidate artifact (format must be ${CANDIDATE_FORMAT}, got '${obj?.format}'); live and mock verification reports are not accepted here`;
    return { ...decideStatus({ checked: 0, total: 256, mismatches: [], errors: [why], structuralOk: false, hashesOk: false, witnesses: [] }), errors: [why], coverage: { checked: 0, total: 256 }, mismatches: [], mismatchCount: 0, netlistSha256: null, specSha256: null, gateCount: null };
  }
  if (obj.onChain !== false || obj.tapedOut !== false || obj.liveVerification !== null) errors.push('artifact claims an on-chain, taped-out or live state; a local candidate never has one');
  const recomputed = await artifactHash(obj);
  if (recomputed !== obj.artifactSha256) errors.push(`artifact hash mismatch: declared ${obj.artifactSha256}, recomputed ${recomputed}`);
  let netlistBytes = null; let spec = null;
  try { netlistBytes = hexToBytes(String(obj.netlist?.hex ?? ''), { maxBytes: 64 * 1024 }); } catch (e) { errors.push(`netlist hex: ${e.message}`); }
  try { spec = normalizeSpec(obj.spec?.document).spec; } catch (e) { errors.push(`spec: ${e.message}`); }
  const r = netlistBytes && spec
    ? await checkCandidate({ netlistBytes, spec, declaredNetlistSha256: obj.netlist?.sha256 ?? '(missing)', declaredSpecSha256: obj.spec?.sha256 ?? '(missing)' })
    : { checked: 0, coverage: { checked: 0, total: 256 }, mismatches: [], errors: [], witnesses: [], passed: false };
  if (r.gateCount !== null && r.gateCount !== undefined && obj.netlist?.gateCount !== r.gateCount) errors.push(`gate count mismatch: declared ${obj.netlist?.gateCount}, recomputed ${r.gateCount}`);
  const allErrors = [...errors, ...(r.errors ?? [])];
  const d = decideStatus({ checked: r.coverage.checked, total: r.coverage.total, mismatches: r.mismatches, errors: allErrors, structuralOk: r.witnesses?.includes('tap02-simulator') ?? false, hashesOk: !allErrors.some((e) => /hash/.test(e)), witnesses: r.witnesses });
  return { ...d, coverage: r.coverage, mismatches: r.mismatches ?? [], mismatchCount: r.mismatchCount ?? 0, errors: allErrors, netlistSha256: r.netlistSha256 ?? null, specSha256: r.specSha256 ?? null, gateCount: r.gateCount ?? null };
}

export function renderCandidateText(a) {
  const L = [];
  const hr = '-'.repeat(72);
  L.push(hr, `TapeMind ${STAGE_LABEL}`, hr);
  L.push(`Result: ${a.check.label}`);
  L.push(`Stage:  ${a.stage}. ${a.notice}`);
  L.push('', 'Policy', `  ${a.policy.title}`, `  ${a.policy.rule}`);
  L.push('  Pins: 0-3 = amount (pin 0 = 1, pin 1 = 2, pin 2 = 4, pin 3 = 8); 4-7 = cap (pin 4 = 1 ... pin 7 = 8). Output pin 0 = allow.');
  L.push(`  Domain: ${a.policy.domain}`);
  L.push('', 'Lifecycle');
  for (const s of a.lifecycle) L.push(`  [${s.reached ? 'x' : ' '}] ${s.label}${s.reached ? '' : ' - NOT REACHED'}`);
  L.push('', 'Hashes and size');
  L.push(`  Spec:      ${a.spec.name}  sha256 ${a.spec.sha256}`);
  if (a.netlist) {
    L.push(`  Netlist:   sha256 ${a.netlist.sha256}  (${a.netlist.byteLength} bytes)`);
    L.push(`  Gates:     ${a.netlist.gateCount} NAND, 0 LATCH, 0 REF; nIn ${a.netlist.nIn}, nOut ${a.netlist.nOut}, nState 0`);
  } else L.push('  Netlist:   none selected');
  L.push(`  Compiler:  ${a.compiler.name} ${a.compiler.version}`);
  L.push(`  Artifact:  sha256 ${a.artifactSha256}`);
  L.push('', 'Candidates (every one checked before selection)');
  for (const c of a.selection.candidates) L.push(`  ${c.construction.padEnd(14)} ${String(c.gateCount ?? '-').padStart(3)} gates  ${c.coverage}  ${c.status}${c.construction === a.selection.selected ? '  <- selected' : ''}`);
  L.push('', `Coverage: ${a.check.coverage.checked}/${a.check.coverage.total} input combinations; witnesses: ${(a.check.witnesses ?? []).join(', ') || 'none'}`);
  if (!a.check.passed) {
    L.push('', 'Why it failed:'); for (const r of a.check.reasons) L.push(`  - ${r}`);
    if (a.check.mismatches.length) { L.push('', 'Counterexamples:'); for (const m of a.check.mismatches.slice(0, 20)) L.push(`  ${m.construction ? m.construction + ': ' : ''}amount=${m.amount} cap=${m.cap} expected allow=${m.expectedAllow} actual allow=${m.actualAllow} (${m.witness})`); }
    if (a.check.errors.length) { L.push('', 'Errors:'); for (const e of a.check.errors.slice(0, 20)) L.push(`  ${e}`); }
  }
  L.push('', 'Limitations');
  for (const s of a.policy.limitations) L.push(`  - ${s}`);
  L.push('', `Guardian/release gate: promotion is ${a.guardian.promotion}. ${a.guardian.note}`);
  L.push('', `Reproduce: ${a.reproduce}`, hr, '');
  return L.join('\n');
}
