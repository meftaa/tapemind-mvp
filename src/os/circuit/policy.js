// Structured policy format "tapemind-policy/1": the reviewable intermediate between a human goal and a
// circuit. Small unsigned integer fields and boolean flags, a list of rules, combined with all/any,
// one output, default DENY. The total input width is at most 12 bits so that every policy can be
// checked exhaustively by the Verifier (4096 inputs at most).
//
// evaluatePolicy() is the reference semantics (plain integer arithmetic). It is written separately
// from the NAND compiler on purpose: the spec derived from it is what candidates are checked against.
import { InvalidInput } from '../kernel/errors.js';
import { hashOf } from '../kernel/canon.js';
import { normalizeSpec, SPEC_FORMAT } from '../../core/spec.js';

export const POLICY_FORMAT = 'tapemind-policy/1';
export const POLICY_LIMITS = Object.freeze({ maxInputBits: 12, maxFieldWidth: 8, maxRules: 6, maxInputs: 8 });
export const OPS = Object.freeze(['<=', '<', '>=', '>', '==', '!=']);
const NAME_RE = /^[a-z][A-Za-z0-9]{0,23}$/;

export function normalizePolicy(raw) {
  if (!raw || typeof raw !== 'object') throw new InvalidInput('policy must be an object');
  if (raw.format !== POLICY_FORMAT) throw new InvalidInput(`policy format must be '${POLICY_FORMAT}'`);
  const inputs = raw.inputs;
  if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > POLICY_LIMITS.maxInputs) throw new InvalidInput(`policy needs 1 to ${POLICY_LIMITS.maxInputs} inputs`);
  const seen = new Set();
  const ins = inputs.map((f) => {
    if (!f || !NAME_RE.test(f.name ?? '')) throw new InvalidInput(`bad input name '${f?.name}'`);
    if (seen.has(f.name)) throw new InvalidInput(`duplicate input '${f.name}'`);
    seen.add(f.name);
    const kind = f.kind === 'flag' ? 'flag' : 'uint';
    const width = kind === 'flag' ? 1 : f.width;
    if (!Number.isInteger(width) || width < 1 || width > POLICY_LIMITS.maxFieldWidth) throw new InvalidInput(`input '${f.name}' width must be 1..${POLICY_LIMITS.maxFieldWidth}`);
    return { name: f.name, kind, width, unit: typeof f.unit === 'string' ? f.unit.slice(0, 24) : (kind === 'flag' ? 'boolean' : 'units'), description: typeof f.description === 'string' ? f.description.slice(0, 200) : '' };
  });
  const bits = ins.reduce((s, f) => s + f.width, 0);
  if (bits > POLICY_LIMITS.maxInputBits) throw new InvalidInput(`policy uses ${bits} input bits; at most ${POLICY_LIMITS.maxInputBits} are supported (exhaustive checking limit)`);
  if (!Array.isArray(raw.rules) || raw.rules.length < 1 || raw.rules.length > POLICY_LIMITS.maxRules) throw new InvalidInput(`policy needs 1 to ${POLICY_LIMITS.maxRules} rules`);
  const byName = new Map(ins.map((f) => [f.name, f]));
  const rules = raw.rules.map((r, i) => {
    if (r && typeof r.flag === 'string') {
      const f = byName.get(r.flag);
      if (!f || f.kind !== 'flag') throw new InvalidInput(`rule ${i}: '${r.flag}' is not a flag input`);
      return { flag: r.flag, negate: Boolean(r.negate) };
    }
    if (!r || !byName.has(r.left)) throw new InvalidInput(`rule ${i}: unknown left input '${r?.left}'`);
    if (byName.get(r.left).kind !== 'uint') throw new InvalidInput(`rule ${i}: left must be a number field`);
    if (!OPS.includes(r.op)) throw new InvalidInput(`rule ${i}: op must be one of ${OPS.join(' ')}`);
    if (r.right !== undefined) {
      const g = byName.get(r.right);
      if (!g || g.kind !== 'uint') throw new InvalidInput(`rule ${i}: unknown right input '${r.right}'`);
      if (r.right === r.left) throw new InvalidInput(`rule ${i}: compares a field with itself`);
      return { left: r.left, op: r.op, right: r.right };
    }
    const w = byName.get(r.left).width;
    if (!Number.isInteger(r.const) || r.const < 0 || r.const >= 2 ** w) throw new InvalidInput(`rule ${i}: const must be an integer 0..${2 ** w - 1} (field width ${w})`);
    return { left: r.left, op: r.op, const: r.const };
  });
  const combine = raw.combine === 'any' ? 'any' : 'all';
  const output = NAME_RE.test(raw.output ?? '') ? raw.output : 'allow';
  const strs = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string').map((s) => s.slice(0, 300)).slice(0, 30) : []);
  return {
    format: POLICY_FORMAT,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'policy',
    goal: typeof raw.goal === 'string' ? raw.goal.slice(0, 1000) : '',
    language: ['en', 'bn', 'zh'].includes(raw.language) ? raw.language : 'en',
    inputs: ins, rules, combine, output, default: 'deny',
    assumptions: strs(raw.assumptions),
    escalation: typeof raw.escalation === 'string' ? raw.escalation.slice(0, 300) : 'If an input is missing, out of range or stale, the caller must DENY and escalate to a human.',
  };
}

export const policyHash = (p) => hashOf(normalizePolicy(p));
export const inputBits = (p) => p.inputs.reduce((s, f) => s + f.width, 0);

/** Pin layout: inputs in declared order, each field LSB first. */
export function pinLayout(p) {
  let lsb = 0;
  return p.inputs.map((f) => { const o = { ...f, lsb, pins: Array.from({ length: f.width }, (_, i) => `${f.name}${f.width === 1 ? '' : i}`) }; lsb += f.width; return o; });
}

/** Caller-side domain guard: every value must be present and fit its field. */
export function checkDomain(p, values) {
  const problems = [];
  for (const f of p.inputs) {
    const v = values?.[f.name];
    if (v === undefined || v === null) problems.push(`${f.name} is missing`);
    else if (f.kind === 'flag' ? !(v === 0 || v === 1 || v === true || v === false) : !(Number.isSafeInteger(v) && v >= 0 && v < 2 ** f.width)) problems.push(`${f.name}=${String(v)} is outside 0..${2 ** f.width - 1}`);
  }
  return { ok: problems.length === 0, problems };
}

const CMP = { '<=': (a, b) => a <= b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '>': (a, b) => a > b, '==': (a, b) => a === b, '!=': (a, b) => a !== b };

/** Reference evaluation on named values (already domain-checked). Returns 0 or 1. */
export function evaluatePolicy(p, values) {
  const d = checkDomain(p, values);
  if (!d.ok) throw new InvalidInput(`out-of-domain input: ${d.problems.join('; ')}`);
  const num = (n) => Number(values[n] === true ? 1 : values[n] === false ? 0 : values[n]);
  const res = p.rules.map((r) => (r.flag !== undefined ? (num(r.flag) === 1) !== r.negate : CMP[r.op](num(r.left), r.right !== undefined ? num(r.right) : r.const)));
  return (p.combine === 'all' ? res.every(Boolean) : res.some(Boolean)) ? 1 : 0;
}

export function unpackValues(p, x) {
  const out = {};
  for (const f of pinLayout(p)) out[f.name] = (x >> f.lsb) & ((1 << f.width) - 1);
  return out;
}
export function packValues(p, values) {
  let x = 0;
  for (const f of pinLayout(p)) x |= (Number(values[f.name] === true ? 1 : values[f.name] === false ? 0 : values[f.name]) & ((1 << f.width) - 1)) << f.lsb;
  return x;
}
export const evalPacked = (p, x) => evaluatePolicy(p, unpackValues(p, x));

/** Derive the declared spec (tapemind-spec/1, truth table) from the reviewed policy. */
export function policyToSpec(p) {
  const layout = pinLayout(p);
  const n = inputBits(p);
  const rows = Array.from({ length: 2 ** n }, (_, x) => evalPacked(p, x));
  const raw = {
    format: SPEC_FORMAT,
    name: p.name.slice(0, 80),
    description: `Derived from ${POLICY_FORMAT} policy ${policyHash(p).slice(0, 18)}…: ${describePolicy(p)}`.slice(0, 1000),
    kind: 'combinational',
    inputs: layout.flatMap((f) => f.pins),
    outputs: [p.output],
    definition: { type: 'table', rows },
    assumptions: [...p.assumptions, 'Callers reject out-of-range or missing values before evaluation.', 'The spec says nothing about whether the inputs are true or fresh.'].slice(0, 50),
  };
  return normalizeSpec(raw).spec;
}

export function describePolicy(p) {
  const r = p.rules.map((x) => (x.flag !== undefined ? `${x.negate ? 'not ' : ''}${x.flag}` : `${x.left} ${x.op} ${x.right ?? x.const}`));
  return `${p.output} = ${r.join(p.combine === 'all' ? ' AND ' : ' OR ')} (otherwise deny)`;
}

/** Boundary inputs worth testing first: each uint field at 0, max, and equal-to-the-other-side. */
export function boundaryCases(p) {
  const base = Object.fromEntries(p.inputs.map((f) => [f.name, 0]));
  const cases = [];
  for (const f of p.inputs) {
    const max = 2 ** f.width - 1;
    for (const v of f.kind === 'flag' ? [0, 1] : [0, 1, max - 1, max]) cases.push({ ...base, [f.name]: Math.max(0, v) });
  }
  for (const r of p.rules) {
    if (r.const !== undefined) for (const d of [-1, 0, 1]) { const v = r.const + d; const w = p.inputs.find((f) => f.name === r.left).width; if (v >= 0 && v < 2 ** w) cases.push({ ...base, [r.left]: v }); }
    if (r.right !== undefined) for (const v of [0, 3, 2 ** Math.min(p.inputs.find((f) => f.name === r.left).width, p.inputs.find((f) => f.name === r.right).width) - 1]) cases.push({ ...base, [r.left]: v, [r.right]: v });
  }
  const uniq = new Map(cases.map((c) => [packValues(p, c), c]));
  return [...uniq.values()];
}

/** The owner-accepted Gate 2 policy, expressed in this format (4-bit amount <= 4-bit cap). */
export const SPEND_CAP_POLICY = Object.freeze({
  format: POLICY_FORMAT, name: 'Spending cap (4-bit)', goal: 'Allow a payment only when amount <= cap.', language: 'en',
  inputs: [{ name: 'amount', width: 4, unit: 'units' }, { name: 'cap', width: 4, unit: 'units' }],
  rules: [{ left: 'amount', op: '<=', right: 'cap' }], combine: 'all', output: 'allow',
  assumptions: ['Amount and cap are in the same units.'],
});
