// NAND optimisation passes (NAND Agent). Each pass must preserve the function; that is not assumed:
// every optimised netlist goes back through the independent Verifier. Passes: structural rebuild
// (dedupe identical gates, fold constants, remove double negation) and dead-gate pruning.
import { NandBuilder, encodeNandRecords, pruneDeadGates, FIRST_INPUT } from '../../candidate/compiler.js';
import { decodeGates } from './compiler.js';
import { sha256 } from '../kernel/canon.js';

export function optimizeGates(gates, nIn) {
  const g = new NandBuilder(nIn);
  const base = FIRST_INPUT + nIn;
  const map = new Map();
  const sig = (s) => (s < base ? s : map.get(s));
  gates.forEach((gt, k) => map.set(base + k, g.nand(sig(gt.a), sig(gt.b))));
  const out = sig(base + gates.length - 1);
  if (out < base) { const s = g.raw(1, out === 1 ? 0 : 1); if (out < 2) g.raw(1, s); else { g.gates.pop(); g.finish(out); } }
  else g.finish(out);
  return pruneDeadGates(g.gates, nIn);
}

export function optimizeNetlist(bytes, nIn) {
  const before = decodeGates(bytes, nIn);
  const after = optimizeGates(before, nIn);
  const out = after.length <= before.length ? after : before;
  const ob = encodeNandRecords(out);
  return { bytes: ob, gates: out, before: before.length, after: out.length, removed: before.length - out.length, netlistSha256: sha256(ob), verificationRequired: true };
}
