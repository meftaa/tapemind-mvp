// Independent exhaustive local check of a candidate netlist against the policy.
//
// For every one of the 256 (amount, cap) pairs, up to four witnesses must agree:
//   1. the independent policy reference   (policy.js referenceAllow: plain integer comparison)
//   2. the project's TAP-02 simulator     (src/core/tap02.js load + beat on the emitted BYTES)
//   3. the compiler's own gate model      (compiler.js evalIr on the gate list), when supplied
//   4. the declared spec's evaluator      (src/core/spec.js compileSpec), when a spec is supplied
// The reference is the judge. The compiler's model alone never certifies anything.
//
// Fail closed: PASS only when all 256 pairs were checked, every witness agreed with the reference
// on every pair, the netlist is well-formed and NAND-only, and every declared hash recomputes.

import { sha256Hex, bytesToHex } from '../core/hex.js';
import { compileSpec, specHash } from '../core/spec.js';
import { load, beat, pack, unpackOutputStrict, IllFormedError, LimitError } from '../core/tap02.js';
import { POLICY, allPairs, encodeInputs, referenceAllow, assertPolicySpec } from './policy.js';
import { evalIr } from './compiler.js';

export const CHECK_STATUS = Object.freeze({ PASSED: 'LOCAL_CHECK_PASSED', FAILED: 'LOCAL_CHECK_FAILED' });
export const PASS_LABEL = 'VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN';
export const PASS_BADGE = 'LOCAL CHECK PASSED — NOT ON-CHAIN';
export const FAIL_LABEL = 'LOCAL CHECK FAILED — NOT VERIFIED';
export const TOTAL_PAIRS = 256;
const MAX_LISTED = 50;

/** Structural checks on raw bytes: whole NAND records only, every opcode 0x00. */
export function nandOnlyScan(bytes) {
  const problems = [];
  if (!(bytes instanceof Uint8Array)) return { ok: false, problems: ['netlist is not a byte array'], records: 0 };
  if (bytes.length === 0) problems.push('netlist is empty');
  if (bytes.length % 7 !== 0) problems.push(`netlist length ${bytes.length} is not a whole number of 7-byte NAND records`);
  for (let p = 0; p + 7 <= bytes.length; p += 7) if (bytes[p] !== 0x00) problems.push(`record at byte ${p} has opcode 0x${bytes[p].toString(16).padStart(2, '0')}, not NAND (0x00)`);
  return { ok: problems.length === 0, problems: problems.slice(0, MAX_LISTED), records: Math.floor(bytes.length / 7) };
}

/** The single place where a pass is decided. Every condition must hold. */
export function decideStatus({ checked, total, mismatches, errors, structuralOk, hashesOk, witnesses }) {
  const reasons = [];
  if (total !== TOTAL_PAIRS) reasons.push(`expected ${TOTAL_PAIRS} input combinations, got a total of ${total}`);
  if (checked !== TOTAL_PAIRS) reasons.push(`incomplete sweep: ${checked}/${TOTAL_PAIRS} combinations checked`);
  if (!Array.isArray(mismatches) || mismatches.length) reasons.push(`${mismatches?.length ?? 'unknown'} mismatch(es) with the reference`);
  if (!Array.isArray(errors) || errors.length) reasons.push(`${errors?.length ?? 'unknown'} error(s)`);
  if (structuralOk !== true) reasons.push('netlist is not a well-formed NAND-only combinational TAP-02 netlist');
  if (hashesOk !== true) reasons.push('a declared hash does not match the recomputed hash');
  if (!Array.isArray(witnesses) || !witnesses.includes('reference') || !witnesses.includes('tap02-simulator')) reasons.push('the reference and the TAP-02 simulator must both be witnesses');
  const passed = reasons.length === 0;
  return { status: passed ? CHECK_STATUS.PASSED : CHECK_STATUS.FAILED, label: passed ? PASS_LABEL : FAIL_LABEL, passed, reasons };
}

/**
 * Check a candidate. `netlistBytes` is required. `ir` (compiler gate list), `spec` (normalized
 * spec) and the declared hashes are optional extra witnesses/bindings; when a declared hash is
 * given it must recompute exactly.
 */
export async function checkCandidate({ netlistBytes, ir = null, spec = null, declaredNetlistSha256 = null, declaredSpecSha256 = null }) {
  const errors = [];
  const mismatches = [];
  const witnesses = ['reference'];
  let structuralOk = false;
  let circuit = null;
  const scan = nandOnlyScan(netlistBytes);
  if (!scan.ok) errors.push(...scan.problems);
  else {
    try {
      circuit = load(netlistBytes, POLICY.nIn, POLICY.nOut);
      if (circuit.counts.latch || circuit.counts.ref || circuit.nState !== 0) errors.push('netlist contains LATCH/REF or state');
      else { structuralOk = true; witnesses.push('tap02-simulator'); }
    } catch (e) {
      errors.push(`TAP-02 well-formedness: ${e instanceof IllFormedError || e instanceof LimitError ? e.message : String(e?.message ?? e)}`);
    }
  }
  const netlistSha256 = netlistBytes instanceof Uint8Array ? await sha256Hex(netlistBytes) : null;
  let hashesOk = netlistSha256 !== null;
  if (declaredNetlistSha256 !== null && declaredNetlistSha256 !== netlistSha256) { hashesOk = false; errors.push(`netlist hash mismatch: declared ${declaredNetlistSha256}, recomputed ${netlistSha256}`); }

  let specFn = null;
  let specSha256 = null;
  if (spec) {
    try {
      assertPolicySpec(spec);
      specFn = compileSpec(spec);
      specSha256 = await specHash(spec);
      witnesses.push('declared-spec');
    } catch (e) { errors.push(`spec: ${e.message}`); }
    if (declaredSpecSha256 !== null && declaredSpecSha256 !== specSha256) { hashesOk = false; errors.push(`spec hash mismatch: declared ${declaredSpecSha256}, recomputed ${specSha256}`); }
  } else if (declaredSpecSha256 !== null) { hashesOk = false; errors.push('a spec hash was declared but no spec was supplied to recompute it'); }
  if (ir) witnesses.push('compiler-ir');

  let checked = 0;
  const pairs = allPairs();
  if (structuralOk) {
    for (const { amount, cap } of pairs) {
      const expected = referenceAllow(amount, cap);
      const pins = encodeInputs(amount, cap);
      const x = pack(pins)[0];
      const got = {};
      try {
        const sim = beat(circuit, [], pins).outputs;
        const strict = unpackOutputStrict(pack(sim), POLICY.nOut);
        if (sim.length !== POLICY.nOut || !strict.ok) throw new Error(strict.reason ?? 'wrong output width');
        got['tap02-simulator'] = sim[0];
        if (ir) got['compiler-ir'] = evalIr(ir, pins)[0];
        if (specFn) got['declared-spec'] = Number(specFn(x));
      } catch (e) {
        errors.push(`amount=${amount} cap=${cap}: ${e.message}`);
        continue;
      }
      checked++;
      for (const [w, actual] of Object.entries(got)) {
        if (actual !== expected) mismatches.push({ amount, cap, inputWord: bytesToHex(Uint8Array.of(x)), expectedAllow: expected, actualAllow: actual, witness: w });
      }
    }
  }
  const decision = decideStatus({ checked, total: pairs.length, mismatches, errors, structuralOk, hashesOk, witnesses });
  return {
    ...decision,
    coverage: { checked, total: pairs.length, method: 'exhaustive local check: every (amount, cap) pair, amount 0-15 x cap 0-15', text: `${checked}/${pairs.length}` },
    witnesses,
    netlistSha256,
    specSha256,
    gateCount: circuit ? circuit.counts.nand : null,
    mismatchCount: mismatches.length,
    mismatches: mismatches.slice(0, MAX_LISTED),
    errors: errors.slice(0, MAX_LISTED),
  };
}
