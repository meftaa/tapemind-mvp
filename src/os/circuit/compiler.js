// General NAND compiler for tapemind-policy/1 (Architect + NAND Agent toolchain). Deterministic: the
// same policy and variant options always give the same bytes. Every construction is untrusted until the
// independent Verifier has checked it exhaustively against the spec derived from the policy.
import { NandBuilder, encodeNandRecords, pruneDeadGates, ZERO, ONE, FIRST_INPUT } from '../../candidate/compiler.js';
import { normalizePolicy, pinLayout, inputBits } from './policy.js';
import { sha256 } from '../kernel/canon.js';
import { InvalidInput, ResourceLimit } from '../kernel/errors.js';

export const OS_COMPILER = Object.freeze({ name: 'tapemind-os-policy-compiler', version: '0.1.0' });
export const VARIANT_AXES = Object.freeze({
  cmpStyle: ['borrow-ripple', 'mux-chain', 'priority-or'],
  eqStyle: ['xnor-and', 'diff-or'],
  xorStyle: ['xor4', 'xor5'],
  combineStyle: ['chain', 'tree'],
});
export const MAX_VARIANTS = 100;
export const MAX_GATES = 4000;

function xorWith(g, style) {
  return style === 'xor5'
    ? (x, y) => g.or(g.and(x, g.not(y)), g.and(g.not(x), y))
    : (x, y) => g.xor(x, y);
}

function reduce(g, sigs, op, style, identity) {
  if (!sigs.length) return identity;
  if (style === 'tree') {
    let level = sigs.slice();
    while (level.length > 1) { const nx = []; for (let i = 0; i < level.length; i += 2) nx.push(i + 1 < level.length ? op(level[i], level[i + 1]) : level[i]); level = nx; }
    return level[0];
  }
  return sigs.slice(1).reduce((acc, s) => op(acc, s), sigs[0]);
}

/** a <= b, unsigned, equal-length bit vectors (LSB first). */
function le(g, a, b, o) {
  const X = xorWith(g, o.xorStyle);
  if (o.cmpStyle === 'mux-chain') {
    let r = ONE;
    for (let i = 0; i < a.length; i++) { const d = X(a[i], b[i]); r = g.nand(g.nand(g.not(d), r), g.nand(d, b[i])); }
    return r;
  }
  if (o.cmpStyle === 'priority-or') {
    let eqAbove = ONE; let lt = ZERO;
    for (let i = a.length - 1; i >= 0; i--) {
      lt = g.or(lt, g.and(eqAbove, g.and(g.not(a[i]), b[i])));
      eqAbove = g.and(eqAbove, g.not(X(a[i], b[i])));
    }
    return g.or(lt, eqAbove);
  }
  let c = ONE; // borrow-ripple: carry out of b + NOT(a) + 1
  for (let i = 0; i < a.length; i++) { const x = b[i]; const y = g.not(a[i]); c = g.nand(g.nand(x, y), g.nand(c, g.or(x, y))); }
  return c;
}

function eq(g, a, b, o) {
  const X = xorWith(g, o.xorStyle);
  if (o.eqStyle === 'diff-or') return g.not(reduce(g, a.map((ai, i) => X(ai, b[i])), (p, q) => g.or(p, q), o.combineStyle, ZERO));
  return reduce(g, a.map((ai, i) => g.not(X(ai, b[i]))), (p, q) => g.and(p, q), o.combineStyle, ONE);
}

function compileRule(g, rule, fields, o) {
  if (rule.flag !== undefined) { const s = fields.get(rule.flag)[0]; return rule.negate ? g.not(s) : s; }
  let a = fields.get(rule.left);
  let b = rule.right !== undefined ? fields.get(rule.right) : Array.from({ length: a.length }, (_, i) => ((rule.const >> i) & 1 ? ONE : ZERO));
  const w = Math.max(a.length, b.length);
  a = [...a, ...Array(w - a.length).fill(ZERO)]; b = [...b, ...Array(w - b.length).fill(ZERO)];
  switch (rule.op) {
    case '<=': return le(g, a, b, o);
    case '>=': return le(g, b, a, o);
    case '<': return g.not(le(g, b, a, o));
    case '>': return g.not(le(g, a, b, o));
    case '==': return eq(g, a, b, o);
    case '!=': return g.not(eq(g, a, b, o));
    default: throw new InvalidInput(`unsupported op ${rule.op}`);
  }
}

export function normalizeOptions(o = {}, nRules = 1) {
  const pick = (axis, v) => (VARIANT_AXES[axis].includes(v) ? v : VARIANT_AXES[axis][0]);
  const cmp = Array.isArray(o.cmpStyle) ? o.cmpStyle : Array(nRules).fill(o.cmpStyle);
  return { cmpStyle: Array.from({ length: nRules }, (_, i) => pick('cmpStyle', cmp[i])), eqStyle: pick('eqStyle', o.eqStyle), xorStyle: pick('xorStyle', o.xorStyle), combineStyle: pick('combineStyle', o.combineStyle) };
}

/** Compile one construction. Returns { gates, bytes, nIn, nOut, options, netlistSha256, nandCount }. */
export function compilePolicy(policyInput, options = {}, { maxGates = MAX_GATES } = {}) {
  const p = normalizePolicy(policyInput);
  const nIn = inputBits(p);
  const opts = normalizeOptions(options, p.rules.length);
  const g = new NandBuilder(nIn);
  const fields = new Map(pinLayout(p).map((f) => [f.name, Array.from({ length: f.width }, (_, i) => g.input(f.lsb + i))]));
  const ruleSigs = p.rules.map((r, i) => compileRule(g, r, fields, { ...opts, cmpStyle: opts.cmpStyle[i] }));
  const out = reduce(g, ruleSigs, p.combine === 'all' ? (x, y) => g.and(x, y) : (x, y) => g.or(x, y), opts.combineStyle, p.combine === 'all' ? ONE : ZERO);
  if (out === ZERO || out === ONE) { const s = g.raw(ONE, out === ONE ? ZERO : ONE); g.raw(ONE, s); } // constant policy: explicit buffer
  else g.finish(out);
  if (g.gates.length > maxGates) throw new ResourceLimit(`construction needs ${g.gates.length} gates, above the ${maxGates}-gate limit`);
  const gates = pruneDeadGates(g.gates, nIn);
  const bytes = encodeNandRecords(gates);
  return { gates, bytes, nIn, nOut: 1, options: opts, netlistSha256: sha256(bytes), nandCount: gates.length, compiler: OS_COMPILER };
}

/** Deterministic enumeration of up to `max` variant option sets (no success guarantee). */
export function variantOptionSets(nRules, max = MAX_VARIANTS) {
  const lim = Math.min(Math.max(1, max | 0), MAX_VARIANTS);
  const axes = [...Array(nRules).fill(VARIANT_AXES.cmpStyle), VARIANT_AXES.eqStyle, VARIANT_AXES.xorStyle, VARIANT_AXES.combineStyle];
  const out = [];
  const idx = Array(axes.length).fill(0);
  for (;;) {
    out.push({ cmpStyle: idx.slice(0, nRules).map((k) => VARIANT_AXES.cmpStyle[k]), eqStyle: VARIANT_AXES.eqStyle[idx[nRules]], xorStyle: VARIANT_AXES.xorStyle[idx[nRules + 1]], combineStyle: VARIANT_AXES.combineStyle[idx[nRules + 2]] });
    if (out.length >= lim) break;
    let k = axes.length - 1;
    while (k >= 0) { idx[k]++; if (idx[k] < axes[k].length) break; idx[k] = 0; k--; }
    if (k < 0) break;
  }
  return out;
}

export function decodeGates(bytes, nIn) {
  if (bytes.length % 7) throw new InvalidInput('NAND-only netlist length must be a multiple of 7');
  const gates = [];
  for (let p = 0; p < bytes.length; p += 7) {
    if (bytes[p] !== 0) throw new InvalidInput('not a NAND-only netlist');
    gates.push({ a: (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3], b: (bytes[p + 4] << 16) | (bytes[p + 5] << 8) | bytes[p + 6] });
  }
  gates.forEach((gt, k) => { const lim = FIRST_INPUT + nIn + k; if (gt.a >= lim || gt.b >= lim) throw new InvalidInput(`gate ${k} reads a signal that is not yet computed`); });
  return gates;
}
