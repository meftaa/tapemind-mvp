// TAP-02 (TapeOut "Circuit Netlist Format and Evaluation Semantics", Draft, updated 2026-10-04):
// decoder, well-formedness check, one-beat evaluator and LSB-first bit packing.
// Written from the TAP-02 text; conformance is checked against the official vectors.json
// (SHA-256 1a02f5cf…203b) in test/tap02.test.js.
// Source: https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md

export const NAND = 0x00;
export const LATCH = 0x01;
export const REF = 0x02;
export const TAP02_VERSION = 'TAP-02 Draft (2026-10-04)';

export const SPEC_LIMITS = Object.freeze({
  maxSignals: 1 << 24,
  maxPins: 1 << 16,
  maxGates: 2 ** 32 - 1,
});

/** Tool-side bounds, required by TAP-02 §7 before evaluating untrusted netlists. */
export const DEFAULT_TOOL_LIMITS = Object.freeze({
  maxNetlistBytes: 2 * 1024 * 1024,
  maxElements: 200_000,
  maxTotalGates: 200_000, // including REF sub-circuits
  maxRefDepth: 4,
  maxStateBits: 4096,
});

export class IllFormedError extends Error {
  constructor(message) { super(message); this.name = 'IllFormedError'; }
}
export class LimitError extends Error {
  constructor(message) { super(message); this.name = 'LimitError'; }
}

/** Decode records (TAP-02 §2). Checks record lengths before reading (§7.2). */
export function decode(bytes, nIn, limits = DEFAULT_TOOL_LIMITS) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('netlist must be a Uint8Array');
  if (bytes.length > limits.maxNetlistBytes) throw new LimitError(`netlist is ${bytes.length} bytes, above the ${limits.maxNetlistBytes}-byte tool limit`);
  const els = [];
  let p = 0;
  let next = 2 + nIn;
  // Field-by-field reads, like reference.py, so a truncation reports the offset of the missing field.
  const take = (k) => { if (p + k > bytes.length) throw new IllFormedError(`truncated record at byte ${p}`); const at0 = p; p += k; return at0; };
  const u24 = () => { const q = take(3); return (bytes[q] << 16) | (bytes[q + 1] << 8) | bytes[q + 2]; };
  while (p < bytes.length) {
    if (els.length >= limits.maxElements) throw new LimitError(`more than ${limits.maxElements} elements`);
    const at = p;
    const op = bytes[take(1)];
    let e;
    if (op === NAND) { const a = u24(); const b = u24(); e = { op, ins: [a, b], nOut: 1 }; }
    else if (op === LATCH) { e = { op, ins: [u24()], nOut: 1 }; }
    else if (op === REF) {
      const q = take(20);
      const cpu = '0x' + Array.from(bytes.slice(q, q + 20), (b) => b.toString(16).padStart(2, '0')).join('');
      const r = take(8);
      let id = 0n; for (let k = 0; k < 8; k++) id = (id << 8n) | BigInt(bytes[r + k]);
      const nIns = bytes[take(1)]; const nOuts = bytes[take(1)];
      const ins = []; for (let k = 0; k < nIns; k++) ins.push(u24());
      e = { op, ins, nOut: nOuts, cpu, id };
    } else {
      throw new IllFormedError(`unknown opcode 0x${op.toString(16).padStart(2, '0')} at byte ${at}`);
    }
    e.firstOut = next;
    next += e.nOut;
    els.push(e);
  }
  return els;
}

/** List the distinct REF targets of a decoded netlist. */
export function refTargets(elements) {
  const seen = new Map();
  for (const e of elements) if (e.op === REF) seen.set(`${e.cpu}#${e.id}`, { cpu: e.cpu, id: e.id });
  return [...seen.values()];
}

/**
 * Decode and check well-formedness (TAP-02 §3). `resolve(cpu, id)` returns an already-loaded
 * sub-circuit or null. Returns a circuit object usable by beat().
 */
export function load(bytes, nIn, nOut, resolve = null, limits = DEFAULT_TOOL_LIMITS, depth = 0) {
  if (depth > limits.maxRefDepth) throw new LimitError(`REF nesting deeper than ${limits.maxRefDepth}`);
  if (!Number.isInteger(nIn) || !Number.isInteger(nOut)) throw new IllFormedError('nIn/nOut must be integers');
  const els = decode(bytes, nIn, limits);
  const nSignals = 2 + nIn + els.reduce((s, e) => s + e.nOut, 0);
  if (nSignals > SPEC_LIMITS.maxSignals) throw new IllFormedError('more than 2^24 signals');
  if (!(nIn >= 0 && nIn <= SPEC_LIMITS.maxPins && nOut >= 1 && nOut <= SPEC_LIMITS.maxPins)) throw new IllFormedError('nIn/nOut out of range');
  if (nSignals - 2 - nIn < nOut) throw new IllFormedError('too few signals for outputs');
  const c = { nIn, nOut, elements: els, nSignals, subs: new Map(), nState: 0, nGates: 0, stateBase: [], counts: { nand: 0, latch: 0, ref: 0 } };
  for (const e of els) {
    for (const s of e.ins) {
      const limit = e.op === LATCH ? nSignals : e.firstOut;
      if (s >= limit) throw new IllFormedError(`signal ${s} referenced by element at ${e.firstOut} is not available`);
    }
    c.stateBase.push(c.nState);
    if (e.op === NAND) { c.counts.nand++; }
    else if (e.op === LATCH) { c.counts.latch++; c.nState += 1; }
    else {
      c.counts.ref++;
      const sub = resolve ? resolve(e.cpu, e.id) : null;
      if (!sub) throw new IllFormedError('REF target is not a circuit of a registered processor');
      if (sub.nIn !== e.ins.length || sub.nOut !== e.nOut) throw new IllFormedError('REF arity does not match the target circuit');
      if (sub.nState > SPEC_LIMITS.maxSignals) throw new IllFormedError('REF size');
      c.subs.set(`${e.cpu}#${e.id}`, sub);
      c.nState += sub.nState;
      c.nGates += sub.nGates;
    }
  }
  c.nGates += c.counts.nand + c.counts.latch;
  if (c.nState > SPEC_LIMITS.maxSignals || c.nGates > SPEC_LIMITS.maxGates) throw new IllFormedError('size overflow');
  if (c.nGates > limits.maxTotalGates) throw new LimitError(`circuit has ${c.nGates} gates including REFs, above the ${limits.maxTotalGates}-gate tool limit`);
  if (c.nState > limits.maxStateBits) throw new LimitError(`circuit has ${c.nState} state bits, above the ${limits.maxStateBits}-bit tool limit`);
  return c;
}

/** One beat (TAP-02 §4). state and inputs are arrays of 0/1. Returns { newState, outputs }. */
export function beat(c, state, inputs) {
  if (state.length !== c.nState || inputs.length !== c.nIn) throw new RangeError('state/input length does not match circuit');
  const s = new Uint8Array(c.nSignals);
  s[1] = 1;
  for (let i = 0; i < c.nIn; i++) s[2 + i] = inputs[i] ? 1 : 0;
  const newState = state.slice();
  let k = 2 + c.nIn;
  c.elements.forEach((e, idx) => {
    const base = c.stateBase[idx];
    if (e.op === NAND) s[k++] = 1 - (s[e.ins[0]] & s[e.ins[1]]);
    else if (e.op === LATCH) s[k++] = state[base] ? 1 : 0;
    else {
      const sub = c.subs.get(`${e.cpu}#${e.id}`);
      const r = beat(sub, state.slice(base, base + sub.nState), e.ins.map((x) => s[x]));
      for (let j = 0; j < sub.nState; j++) newState[base + j] = r.newState[j];
      for (const o of r.outputs) s[k++] = o;
    }
  });
  c.elements.forEach((e, idx) => { if (e.op === LATCH) newState[c.stateBase[idx]] = s[e.ins[0]]; });
  return { newState, outputs: Array.from(s.slice(c.nSignals - c.nOut)) };
}

/** Pack bits LSB-first (TAP-02 §5): bit i -> bit (i mod 8) of byte floor(i/8). */
export function pack(bits) {
  const out = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((v, i) => { if (v) out[i >> 3] |= 1 << (i & 7); });
  return out;
}

/** Unpack leniently, the way the deployed evaluator reads inputs/state (missing bytes = 0). */
export function unpack(bytes, n) {
  return Array.from({ length: n }, (_, i) => ((i >> 3) < bytes.length ? (bytes[i >> 3] >> (i & 7)) & 1 : 0));
}

/** Strict output check: exactly ceil(n/8) bytes, unused high bits zero (TAP-02 §5 for outputs). */
export function unpackOutputStrict(bytes, n) {
  const want = Math.ceil(n / 8);
  if (bytes.length !== want) return { ok: false, reason: `output is ${bytes.length} bytes, expected ${want}` };
  if (n % 8 && bytes[want - 1] >> (n % 8)) return { ok: false, reason: 'unused output padding bits are not zero' };
  return { ok: true, bits: unpack(bytes, n) };
}

export const intToBits = (x, n) => Array.from({ length: n }, (_, i) => Number((BigInt(x) >> BigInt(i)) & 1n));
export const bitsToInt = (bits) => bits.reduce((acc, b, i) => acc | (BigInt(b ? 1 : 0) << BigInt(i)), 0n);

/** Evaluate a combinational circuit (nState = 0) on packed input integer x; returns output integer (BigInt). */
export function evalComb(c, x) {
  if (c.nState !== 0) throw new Error('circuit has state; use beat()');
  return bitsToInt(beat(c, [], intToBits(x, c.nIn)).outputs);
}
