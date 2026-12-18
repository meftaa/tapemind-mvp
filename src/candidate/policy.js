// The one policy this milestone supports, written down independently of the compiler and of
// src/core/spec.js, so that the code that builds a candidate is never the code that certifies it.
//
// Policy "amount within cap" (4-bit, per transaction, illustrative only):
//   input pins 0-3 = amount, unsigned, least significant bit first (pin 0 = 1, pin 3 = 8)
//   input pins 4-7 = cap,    unsigned, least significant bit first (pin 4 = 1, pin 7 = 8)
//   output pin 0   = allow:  1 exactly when amount <= cap, otherwise 0
// Amount and cap are abstract values in the same units, 0 to 15. Values above 15 are outside
// the circuit's domain: the caller must reject them BEFORE evaluation (they cannot be encoded
// in 4 bits, and truncating them would silently change the answer).
// This is a per-transaction comparator only. It is not a daily budget, balance tracker,
// payment executor, wallet policy or real-money safety guarantee.

import { InputError } from '../core/hex.js';

export const POLICY = Object.freeze({
  id: 'amount-le-cap-4bit',
  title: 'Amount within cap (4-bit, per transaction)',
  rule: 'allow = 1 exactly when amount <= cap; otherwise allow = 0',
  nIn: 8,
  nOut: 1,
  width: 4,
  maxValue: 15,
  amountPins: Object.freeze([0, 1, 2, 3]),
  capPins: Object.freeze([4, 5, 6, 7]),
  inputNames: Object.freeze(['amount0', 'amount1', 'amount2', 'amount3', 'cap0', 'cap1', 'cap2', 'cap3']),
  outputNames: Object.freeze(['allow']),
});

export const DOMAIN_LIMIT = 'Amount and cap must each be whole numbers from 0 to 15 in the same units. Any value above 15 (or negative, or fractional) must be rejected by the caller before the circuit is evaluated. The circuit cannot see such values: 4 input bits can only hold 0 to 15.';

export const SCOPE_LIMITS = Object.freeze([
  'Per-transaction comparator only: it compares one amount with one cap.',
  'It is not a daily budget, a balance tracker, a payment executor or a wallet policy, and it does not enforce any spending limit by itself.',
  'It is not a real-money safety guarantee. Whoever feeds the inputs must report them truthfully; the circuit cannot check that.',
  DOMAIN_LIMIT,
]);

function checkValue(v, name) {
  if (!Number.isInteger(v) || v < 0 || v > POLICY.maxValue) throw new RangeError(`${name} must be a whole number from 0 to ${POLICY.maxValue}; got ${v}. Values outside 0-15 must be rejected before the circuit.`);
}

/** Caller-side domain guard. Throws for anything the circuit cannot represent. */
export function assertInDomain(amount, cap) { checkValue(amount, 'amount'); checkValue(cap, 'cap'); }

/** The independent reference: plain integer comparison, no bits, no spec, no netlist. */
export function referenceAllow(amount, cap) {
  assertInDomain(amount, cap);
  return amount <= cap ? 1 : 0;
}

/** Input pin values for (amount, cap): pins 0-3 amount LSB first, pins 4-7 cap LSB first. */
export function encodeInputs(amount, cap) {
  assertInDomain(amount, cap);
  const pins = new Array(POLICY.nIn).fill(0);
  let a = amount; let c = cap;
  for (let k = 0; k < POLICY.width; k++) {
    pins[POLICY.amountPins[k]] = a % 2; a = Math.floor(a / 2);
    pins[POLICY.capPins[k]] = c % 2; c = Math.floor(c / 2);
  }
  return pins;
}

/** Inverse of encodeInputs, for display and tests. */
export function decodeInputs(pins) {
  if (!Array.isArray(pins) || pins.length !== POLICY.nIn) throw new RangeError('expected 8 input pins');
  let amount = 0; let cap = 0;
  for (let k = POLICY.width - 1; k >= 0; k--) { amount = amount * 2 + (pins[POLICY.amountPins[k]] ? 1 : 0); cap = cap * 2 + (pins[POLICY.capPins[k]] ? 1 : 0); }
  return { amount, cap };
}

/** Every (amount, cap) pair in a fixed order: amount 0..15 outer, cap 0..15 inner. 256 pairs. */
export function allPairs() {
  const out = [];
  for (let amount = 0; amount <= POLICY.maxValue; amount++) for (let cap = 0; cap <= POLICY.maxValue; cap++) out.push({ amount, cap });
  return out;
}

/**
 * Fail-closed check that a normalized spec (from src/core/spec.js normalizeSpec) declares exactly
 * this policy. Anything else is unsupported by the candidate compiler in this version.
 */
export function assertPolicySpec(spec) {
  const bad = (why) => { throw new InputError(`unsupported spec for the local candidate compiler: ${why}. Only the 4-bit "amount <= cap" policy (examples/specs/spend-cap.json) is supported.`); };
  if (!spec || typeof spec !== 'object') bad('no spec');
  if (spec.kind !== 'combinational') bad(`kind is ${spec.kind}`);
  const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);
  if (!same(spec.inputs, POLICY.inputNames)) bad(`inputs must be exactly ${POLICY.inputNames.join(', ')} in that order`);
  if (!same(spec.outputs, POLICY.outputNames)) bad('outputs must be exactly [allow]');
  const d = spec.definition;
  if (!d || d.type !== 'compare') bad(`definition type is ${d?.type}, expected compare`);
  if (d.op !== '<=') bad(`compare op is ${d.op}, expected <=`);
  if (!d.left || d.left.lsb !== 0 || d.left.width !== 4 || d.left.const !== undefined) bad('left field must be pins 0-3 (lsb 0, width 4)');
  if (!d.right || d.right.lsb !== 4 || d.right.width !== 4 || d.right.const !== undefined) bad('right field must be pins 4-7 (lsb 4, width 4)');
  return true;
}
