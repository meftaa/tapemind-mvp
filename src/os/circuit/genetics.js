// Circuit DNA records, Mutation Lab edits and breeding (crossover). Every child is a NEW UNTRUSTED
// candidate: its lineage and exact diff are recorded, and it must pass the full Verifier and Guardian
// path from scratch. Nothing here edits a stored or live circuit in place.
import { encodeNandRecords, FIRST_INPUT, pruneDeadGates } from '../../candidate/compiler.js';
import { decodeGates } from './compiler.js';
import { sha256, hashOf, prng } from '../kernel/canon.js';

export const DNA_FORMAT = 'tapemind-circuit-dna/1';
export const MUTATIONS = Object.freeze(['rewire-input', 'swap-operands', 'insert-double-not', 'bypass-gate', 'invert-output']);

export function dnaRecord({ bytes, nIn, nOut = 1, specHash = null, parents = [], origin = {}, license = 'project-internal', provenance = 'generated in the TapeMind sandbox' }) {
  const netlistSha256 = sha256(bytes);
  const rec = { format: DNA_FORMAT, netlistSha256, nIn, nOut, nandCount: bytes.length / 7, netlistHex: Buffer.from(bytes).toString('hex'), specHash, parents: [...parents].sort(), origin, license, provenance, trusted: false, verificationRequired: true };
  rec.dnaId = hashOf({ netlistSha256, parents: rec.parents, origin });
  return rec;
}

export const bytesOf = (rec) => Uint8Array.from(Buffer.from(rec.netlistHex, 'hex'));

function diffGates(a, b) {
  const out = [];
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (!a[i] || !b[i] || a[i].a !== b[i].a || a[i].b !== b[i].b) out.push({ gate: i, before: a[i] ?? null, after: b[i] ?? null });
  return out;
}

export function mutate(bytes, nIn, { op, seed = 1 } = {}) {
  if (!MUTATIONS.includes(op)) throw new RangeError(`unknown mutation '${op}'`);
  const gates = decodeGates(bytes, nIn).map((g) => ({ ...g }));
  const rnd = prng(seed);
  const base = FIRST_INPUT + nIn;
  const k = Math.floor(rnd() * gates.length);
  let out = gates;
  if (op === 'rewire-input') { const lim = base + k; gates[k].a = Math.floor(rnd() * lim); }
  else if (op === 'swap-operands') { [gates[k].a, gates[k].b] = [gates[k].b, gates[k].a]; }
  else if (op === 'insert-double-not') {
    const last = gates.length - 1; const s = base + last; // re-buffer the output twice: NOT NOT out
    out = [...gates, { a: 1, b: s }, { a: 1, b: s + 1 }];
  } else if (op === 'bypass-gate') {
    if (gates.length > 1 && k < gates.length - 1) { const src = gates[k].a; out = gates.map((g) => ({ a: g.a === base + k ? src : g.a, b: g.b === base + k ? src : g.b })); }
  } else if (op === 'invert-output') { const s = base + gates.length - 1; out = [...gates, { a: 1, b: s }]; }
  out = op === 'bypass-gate' ? pruneDeadGates(out, nIn) : out;
  const child = encodeNandRecords(out);
  return { op, seed, bytes: child, netlistSha256: sha256(child), parentSha256: sha256(bytes), diff: diffGates(decodeGates(bytes, nIn), out), trusted: false, verificationRequired: true };
}

/** Single-point crossover of two NAND-only parents with the same input count. Signals are clamped. */
export function crossover(bytesA, bytesB, nIn, { seed = 1 } = {}) {
  const A = decodeGates(bytesA, nIn); const B = decodeGates(bytesB, nIn);
  const rnd = prng(seed);
  const cut = 1 + Math.floor(rnd() * Math.max(1, Math.min(A.length, B.length) - 1));
  const base = FIRST_INPUT + nIn;
  const child = [...A.slice(0, cut), ...B.slice(cut)].map((g, k) => { const lim = base + k; return { a: g.a < lim ? g.a : g.a % lim, b: g.b < lim ? g.b : g.b % lim }; });
  const pruned = pruneDeadGates(child, nIn);
  const bytes = encodeNandRecords(pruned);
  return { cut, bytes, netlistSha256: sha256(bytes), parents: [sha256(bytesA), sha256(bytesB)].sort(), trusted: false, verificationRequired: true };
}
