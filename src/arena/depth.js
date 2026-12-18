// NAND logic depth (gate levels) of a NAND-only, combinational TAP-02 netlist. LOCAL ONLY.
//
// Definition (TAP-02 signal numbering: signal 0 = constant 0, signal 1 = constant 1, then the input
// pins, then one signal per element in record order; the outputs are the LAST nOut signals):
//   - primary inputs (and the two constant signals) have depth 0;
//   - each NAND gate has depth 1 + the larger depth of its two input signals;
//   - the circuit's depth is the largest depth of any output signal.
// Gates that reach no output (dead gates) still count toward the NAND count, but not toward depth.
//
// This is a structural count of gate levels in the netlist graph. It is not latency, timing, gas,
// tape-out cost or financial savings, and nothing in this project shows that it predicts any of them.
// It is computed only from a netlist that src/core/tap02.js load() has decoded and found well-formed;
// any declared depth in a candidate file is ignored.

import { load, NAND } from '../core/tap02.js';

export const LOGIC_DEPTH_LABEL = 'NAND logic depth (gate levels)';

/** Depth of an already-loaded circuit (the object load() returns). Throws unless NAND-only and stateless. */
export function nandLogicDepth(circuit) {
  if (!circuit || !Array.isArray(circuit.elements) || !Number.isInteger(circuit.nIn) || !Number.isInteger(circuit.nOut) || !Number.isInteger(circuit.nSignals)) {
    throw new TypeError('logic depth needs a circuit decoded by tap02 load()');
  }
  if (circuit.nState !== 0 || circuit.elements.some((e) => e.op !== NAND || e.ins.length !== 2 || e.nOut !== 1)) {
    throw new RangeError('logic depth is defined here only for NAND-only combinational netlists (no LATCH, no REF, no state)');
  }
  const depth = new Array(circuit.nSignals).fill(0);
  for (const e of circuit.elements) {
    const [a, b] = e.ins;
    if (!(a < e.firstOut && b < e.firstOut)) throw new RangeError(`gate at signal ${e.firstOut} reads a signal that is not yet available`);
    depth[e.firstOut] = 1 + Math.max(depth[a], depth[b]);
  }
  let max = 0;
  for (let s = circuit.nSignals - circuit.nOut; s < circuit.nSignals; s++) max = Math.max(max, depth[s]);
  return max;
}

/** Decode and check the bytes with tap02 load(), then compute the depth. Throws on any problem. */
export function logicDepthOfNetlist(bytes, nIn, nOut) {
  return nandLogicDepth(load(bytes, nIn, nOut));
}

/**
 * The Arena's structural measurement of a netlist that already passed the full local check:
 * decodes the bytes again with tap02 load() and returns the NAND count and the logic depth.
 */
export function measureNetlist(bytes, nIn, nOut) {
  const circuit = load(bytes, nIn, nOut);
  return { nandCount: circuit.counts.nand, logicDepth: nandLogicDepth(circuit) };
}
