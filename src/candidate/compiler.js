// Deterministic local compiler: the 4-bit "amount <= cap" policy -> a NAND-only TAP-02 netlist.
// No network, no clock, no randomness: the same spec and compiler version always give the same bytes.
//
// TAP-02 signal numbering (§2): signal 0 = constant 0, signal 1 = constant 1, signals 2..2+nIn-1 are
// the input pins, then one signal per element in record order. The circuit's outputs are the LAST
// nOut signals, so the gate that computes `allow` must be the final record.
// Only NAND records (opcode 0x00, 7 bytes: op, a:u24, b:u24) are emitted. Never LATCH or REF.
//
// This module builds candidates. It does not certify them: see check.js.

import { POLICY } from './policy.js';

export const COMPILER = Object.freeze({ name: 'tapemind-candidate-compiler', version: '0.1.0' });
export const ZERO = 0;
export const ONE = 1;
export const FIRST_INPUT = 2;

/** A tiny NAND-graph builder with constant folding, double-negation removal and structural sharing. */
export class NandBuilder {
  constructor(nIn) {
    this.nIn = nIn;
    this.gates = []; // { a, b } in record order; gate k is signal FIRST_INPUT + nIn + k
    this.cache = new Map();
    this.notOf = new Map(); // signal -> the signal it inverts (for NOT gates only)
  }
  input(i) { if (!Number.isInteger(i) || i < 0 || i >= this.nIn) throw new RangeError(`no input pin ${i}`); return FIRST_INPUT + i; }
  sig(k) { return FIRST_INPUT + this.nIn + k; }
  raw(a, b) { this.gates.push({ a, b }); return this.sig(this.gates.length - 1); }
  nand(x, y) {
    let a = Math.min(x, y); const b = Math.max(x, y);
    if (a === ZERO) return ONE;                       // NAND(0, y) = 1
    if (a === ONE && b === ONE) return ZERO;          // NAND(1, 1) = 0
    if (a === b) a = ONE;                              // NAND(x, x) = NOT x, written as NAND(x, 1)
    if (a === ONE && this.notOf.has(b)) return this.notOf.get(b); // NOT(NOT x) = x
    const key = `${a},${b}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const s = this.raw(a, b);
    this.cache.set(key, s);
    if (a === ONE) this.notOf.set(s, b);
    return s;
  }
  not(x) { return this.nand(x, ONE); }
  and(x, y) { return this.not(this.nand(x, y)); }
  or(x, y) { return this.nand(this.not(x), this.not(y)); }
  xor(x, y) { const t = this.nand(x, y); return this.nand(this.nand(x, t), this.nand(y, t)); }
  /** Make `s` the last signal (TAP-02 outputs are the last nOut signals). Adds a buffer only if needed. */
  finish(s) {
    if (this.gates.length > 0 && s === this.sig(this.gates.length - 1)) return;
    const n = this.raw(Math.min(s, ONE), Math.max(s, ONE)); // NOT s (unshared on purpose)
    this.raw(ONE, n);                                       // NOT NOT s = s
  }
}

/**
 * Candidate constructions. Each returns the `allow` signal. They are independent ways to compute
 * amount <= cap; all are checked exhaustively before one is selected.
 */
export const CONSTRUCTIONS = Object.freeze({
  // amount <= cap  <=>  cap - amount does not borrow  <=>  carry out of cap + NOT(amount) + 1.
  // Ripple carry from bit 0 to bit 3: c0 = 1, c(i+1) = MAJ(cap_i, NOT amount_i, c_i), allow = c4.
  'borrow-ripple': (g) => {
    let c = ONE;
    for (let i = 0; i < POLICY.width; i++) {
      const x = g.input(POLICY.capPins[i]);
      const y = g.not(g.input(POLICY.amountPins[i]));
      const or = g.or(x, y);
      c = c === ONE ? or : g.nand(g.nand(x, y), g.nand(c, or)); // MAJ(x, y, c) = (x and y) or (c and (x or y))
    }
    return c;
  },
  // Scan from bit 0 to bit 3; a higher differing bit decides: le = (amount_i == cap_i) ? le : cap_i.
  'mux-chain': (g) => {
    let le = ONE; // equal so far -> amount <= cap
    for (let i = 0; i < POLICY.width; i++) {
      const a = g.input(POLICY.amountPins[i]);
      const c = g.input(POLICY.capPins[i]);
      const diff = g.xor(a, c);
      le = g.nand(g.nand(g.not(diff), le), g.nand(diff, c)); // diff ? c : le
    }
    return le;
  },
});

/** Encode NAND gates as TAP-02 records. */
export function encodeNandRecords(gates) {
  const out = new Uint8Array(gates.length * 7);
  gates.forEach(({ a, b }, k) => {
    for (const v of [a, b]) if (!Number.isInteger(v) || v < 0 || v >= 2 ** 24) throw new RangeError(`signal ${v} does not fit u24`);
    const p = k * 7;
    out[p] = 0x00;
    out[p + 1] = (a >> 16) & 255; out[p + 2] = (a >> 8) & 255; out[p + 3] = a & 255;
    out[p + 4] = (b >> 16) & 255; out[p + 5] = (b >> 8) & 255; out[p + 6] = b & 255;
  });
  return out;
}

/** Build one construction. Returns the gate list (IR) and the netlist bytes. */
export function compileConstruction(name, construction = CONSTRUCTIONS[name]) {
  if (typeof construction !== 'function') throw new Error(`unknown construction '${name}'`);
  const g = new NandBuilder(POLICY.nIn);
  const out = construction(g);
  if (!Number.isInteger(out)) throw new Error(`construction '${name}' returned no signal`);
  g.finish(out);
  const gates = pruneDeadGates(g.gates, POLICY.nIn);
  return { name, nIn: POLICY.nIn, nOut: POLICY.nOut, gates, bytes: encodeNandRecords(gates) };
}

/**
 * Remove gates the output does not depend on, keeping record order and renumbering signals.
 * The last gate is the output (single-output circuits only).
 */
export function pruneDeadGates(gates, nIn) {
  const base = FIRST_INPUT + nIn;
  const live = new Array(gates.length).fill(false);
  if (gates.length) live[gates.length - 1] = true;
  for (let k = gates.length - 1; k >= 0; k--) {
    if (!live[k]) continue;
    for (const s of [gates[k].a, gates[k].b]) if (s >= base) live[s - base] = true;
  }
  const remap = new Map();
  const out = [];
  const map = (s) => (s < base ? s : remap.get(s));
  gates.forEach((gt, k) => {
    if (!live[k]) return;
    out.push({ a: map(gt.a), b: map(gt.b) });
    remap.set(base + k, base + out.length - 1);
  });
  return out;
}

/**
 * The compiler's own model of a candidate: evaluate the gate list (IR) directly.
 * Used as one witness in check.js; it is never the only one.
 */
export function evalIr(ir, pins) {
  if (pins.length !== ir.nIn) throw new RangeError('wrong number of input pins');
  const s = [0, 1, ...pins.map((v) => (v ? 1 : 0))];
  for (const { a, b } of ir.gates) {
    if (a >= s.length || b >= s.length) throw new Error('gate reads a signal that is not computed yet');
    s.push(1 - (s[a] & s[b]));
  }
  return s.slice(s.length - ir.nOut);
}
