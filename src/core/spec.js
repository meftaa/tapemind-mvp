// Declared circuit specifications ("tapemind-spec/1") and their reference evaluator.
//
// Pin convention (matches TAP-02 §2/§5): inputs[i] is input pin i, which is bit i of the packed
// input integer x; outputs[j] is output pin j, bit j of the packed output integer.
//
// A spec is a combinational truth-table claim. Supported definitions:
//   { "type": "builtin", "id": "NAND2" }
//   { "type": "expr", "outputs": { "y": "not (a and b)" } }        operators: not ! ~, and & &&, xor ^, or | ||, 0 1 true false
//   { "type": "table", "rows": [1, 1, 1, 0] }                      output word for each input index 0..2^n-1
//   { "type": "compare", "left": {"lsb":0,"width":4}, "op": "<=", "right": {"lsb":4,"width":4} }   unsigned fields, one output

import { canonicalJson, InputError, sha256Hex } from './hex.js';

export const SPEC_FORMAT = 'tapemind-spec/1';
export const SPEC_LIMITS = Object.freeze({ maxInputs: 16, maxOutputs: 30, maxExprLength: 4000, maxExprNodes: 2000, maxExprDepth: 64 });
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const RESERVED = new Set(['and', 'or', 'xor', 'not', 'true', 'false', '__proto__', 'constructor', 'prototype', 'hasownproperty', 'tostring', 'valueof']);

const bit = (x, i) => (x >> i) & 1;
const pins = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

/** Builtin library. f(x) returns the packed output word for packed input x. Written for TapeMind. */
export const BUILTINS = Object.freeze({
  BUF: { inputs: ['a'], outputs: ['y'], f: (x) => bit(x, 0), doc: 'y = a' },
  NOT: { inputs: ['a'], outputs: ['y'], f: (x) => 1 - bit(x, 0), doc: 'y = not a' },
  AND2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => bit(x, 0) & bit(x, 1), doc: 'y = a and b' },
  OR2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => bit(x, 0) | bit(x, 1), doc: 'y = a or b' },
  NAND2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => 1 - (bit(x, 0) & bit(x, 1)), doc: 'y = not (a and b)' },
  NOR2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => 1 - (bit(x, 0) | bit(x, 1)), doc: 'y = not (a or b)' },
  XOR2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => bit(x, 0) ^ bit(x, 1), doc: 'y = a xor b' },
  XNOR2: { inputs: ['a', 'b'], outputs: ['y'], f: (x) => 1 - (bit(x, 0) ^ bit(x, 1)), doc: 'y = not (a xor b)' },
  AND3: { inputs: ['a', 'b', 'c'], outputs: ['y'], f: (x) => (x === 7 ? 1 : 0), doc: 'y = a and b and c' },
  OR3: { inputs: ['a', 'b', 'c'], outputs: ['y'], f: (x) => (x ? 1 : 0), doc: 'y = a or b or c' },
  XOR3: { inputs: ['a', 'b', 'c'], outputs: ['y'], f: (x) => bit(x, 0) ^ bit(x, 1) ^ bit(x, 2), doc: 'y = a xor b xor c' },
  MAJ3: { inputs: ['a', 'b', 'c'], outputs: ['y'], f: (x) => (bit(x, 0) + bit(x, 1) + bit(x, 2) >= 2 ? 1 : 0), doc: 'y = majority(a, b, c)' },
  MUX2: { inputs: ['d0', 'd1', 'sel'], outputs: ['y'], f: (x) => (bit(x, 2) ? bit(x, 1) : bit(x, 0)), doc: 'y = sel ? d1 : d0' },
  HALF_ADDER: { inputs: ['a', 'b'], outputs: ['sum', 'carry'], f: (x) => (bit(x, 0) ^ bit(x, 1)) | ((bit(x, 0) & bit(x, 1)) << 1), doc: 'sum = a xor b, carry = a and b' },
  FULL_ADDER: { inputs: ['a', 'b', 'cin'], outputs: ['sum', 'cout'], f: (x) => bit(x, 0) + bit(x, 1) + bit(x, 2), doc: '{cout,sum} = a + b + cin' },
  POPCOUNT8: { inputs: pins('in', 8), outputs: pins('count', 4), f: (x) => { let c = 0; for (let k = 0; k < 8; k++) c += bit(x, k); return c; }, doc: 'count = number of 1 inputs (LSB first)' },
  PARITY8: { inputs: pins('in', 8), outputs: ['parity'], f: (x) => { let c = 0; for (let k = 0; k < 8; k++) c ^= bit(x, k); return c; }, doc: 'parity = xor of all 8 inputs' },
  LE4: { inputs: [...pins('amount', 4), ...pins('cap', 4)], outputs: ['allow'], f: (x) => ((x & 15) <= ((x >> 4) & 15) ? 1 : 0), doc: 'allow = amount <= cap (unsigned 4-bit, LSB first)' },
});

// ---------- boolean expression parser ----------
function tokenize(src) {
  if (src.length > SPEC_LIMITS.maxExprLength) throw new InputError(`expression longer than ${SPEC_LIMITS.maxExprLength} characters`);
  const toks = [];
  const re = /\s*(?:(\(|\))|(&&|\|\||[&|^!~])|([A-Za-z_][A-Za-z0-9_]*)|([01]))/y;
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new InputError(`unexpected character '${src[i]}' at position ${i}`);
    i = re.lastIndex;
    if (m[1]) toks.push({ t: m[1] });
    else if (m[2]) toks.push({ t: { '&&': 'and', '&': 'and', '||': 'or', '|': 'or', '^': 'xor', '!': 'not', '~': 'not' }[m[2]] });
    else if (m[3]) {
      const w = m[3].toLowerCase();
      if (w === 'and' || w === 'or' || w === 'xor' || w === 'not') toks.push({ t: w });
      else if (w === 'true') toks.push({ t: 'const', v: 1 });
      else if (w === 'false') toks.push({ t: 'const', v: 0 });
      else toks.push({ t: 'id', v: m[3] });
    } else toks.push({ t: 'const', v: Number(m[4]) });
  }
  return toks;
}

/** Parse an expression to an AST. Precedence: not > and > xor > or. */
export function parseExpr(src, inputNames) {
  const toks = tokenize(String(src));
  let p = 0;
  let nodes = 0;
  const known = new Map(inputNames.map((n, i) => [n, i]));
  const node = (n) => { if (++nodes > SPEC_LIMITS.maxExprNodes) throw new InputError('expression too large'); return n; };
  const peek = () => toks[p]?.t;
  function binary(next, op, depth) {
    let l = next(depth + 1);
    while (peek() === op) { p++; l = node({ k: op, a: l, b: next(depth + 1) }); }
    return l;
  }
  const orE = (d) => binary(xorE, 'or', d);
  const xorE = (d) => binary(andE, 'xor', d);
  const andE = (d) => binary(unary, 'and', d);
  function unary(d) {
    if (d > SPEC_LIMITS.maxExprDepth) throw new InputError('expression nested too deeply');
    const tk = toks[p];
    if (!tk) throw new InputError('expression ended unexpectedly');
    if (tk.t === 'not') { p++; return node({ k: 'not', a: unary(d + 1) }); }
    if (tk.t === '(') { p++; const e = orE(d + 1); if (peek() !== ')') throw new InputError("missing ')'"); p++; return e; }
    if (tk.t === 'const') { p++; return node({ k: 'const', v: tk.v }); }
    if (tk.t === 'id') {
      p++;
      if (!known.has(tk.v)) throw new InputError(`unknown input '${tk.v}' in expression`);
      return node({ k: 'var', i: known.get(tk.v) });
    }
    throw new InputError(`unexpected '${tk.t}' in expression`);
  }
  const ast = orE(0);
  if (p !== toks.length) throw new InputError(`unexpected '${toks[p].t === 'id' ? toks[p].v : toks[p].t}' after end of expression`);
  return ast;
}

export function evalExpr(ast, x) {
  switch (ast.k) {
    case 'const': return ast.v;
    case 'var': return bit(x, ast.i);
    case 'not': return 1 - evalExpr(ast.a, x);
    case 'and': return evalExpr(ast.a, x) & evalExpr(ast.b, x);
    case 'or': return evalExpr(ast.a, x) | evalExpr(ast.b, x);
    case 'xor': return evalExpr(ast.a, x) ^ evalExpr(ast.b, x);
    default: throw new Error('bad AST');
  }
}

function usedVars(ast, set = new Set()) {
  if (ast.k === 'var') set.add(ast.i);
  if (ast.a) usedVars(ast.a, set);
  if (ast.b) usedVars(ast.b, set);
  return set;
}

function checkNames(list, what) {
  if (!Array.isArray(list)) throw new InputError(`${what} must be an array of names`);
  const seen = new Set();
  for (const n of list) {
    if (typeof n !== 'string' || !NAME_RE.test(n) || RESERVED.has(n.toLowerCase())) throw new InputError(`invalid ${what} name '${n}' (letters, digits, _ ; max 32; not a keyword)`);
    if (seen.has(n)) throw new InputError(`duplicate ${what} name '${n}'`);
    seen.add(n);
  }
}

function checkField(f, nIn, label) {
  if (!f || !Number.isInteger(f.lsb) || !Number.isInteger(f.width)) throw new InputError(`${label} needs integer lsb and width`);
  if (f.width < 1 || f.width > 16 || f.lsb < 0 || f.lsb + f.width > nIn) throw new InputError(`${label} pins out of range`);
}

/**
 * Validate and normalize a spec object (or JSON text). Returns
 * { spec, warnings } where spec is the canonical form used for hashing and evaluation.
 */
export function normalizeSpec(input) {
  let raw = input;
  if (typeof raw === 'string') {
    if (raw.length > 200_000) throw new InputError('spec text too large');
    try { raw = JSON.parse(raw); } catch (e) { throw new InputError('spec is not valid JSON: ' + e.message); }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new InputError('spec must be a JSON object');
  if (raw.format !== undefined && raw.format !== SPEC_FORMAT) throw new InputError(`unsupported spec format '${raw.format}', expected '${SPEC_FORMAT}'`);
  const warnings = [];
  let def = raw.definition ?? (raw.builtin ? { type: 'builtin', id: raw.builtin } : null);
  if (!def || typeof def !== 'object') throw new InputError('spec needs a "definition" (or "builtin")');
  if (raw.kind !== undefined && raw.kind !== 'combinational') throw new InputError(`spec kind '${raw.kind}' is not supported; only "combinational" specs are supported in this version`);

  let inputs = raw.inputs;
  let outputs = raw.outputs;
  if (def.type === 'builtin') {
    const b = BUILTINS[def.id];
    if (!b) throw new InputError(`unknown builtin '${def.id}'. Known: ${Object.keys(BUILTINS).join(', ')}`);
    inputs = inputs ?? b.inputs;
    outputs = outputs ?? b.outputs;
    if (inputs.length !== b.inputs.length || outputs.length !== b.outputs.length) throw new InputError(`builtin ${def.id} has ${b.inputs.length} inputs and ${b.outputs.length} outputs`);
    def = { type: 'builtin', id: def.id };
  }
  checkNames(inputs, 'input');
  checkNames(outputs, 'output');
  if (inputs.length > SPEC_LIMITS.maxInputs) throw new InputError(`at most ${SPEC_LIMITS.maxInputs} inputs are supported`);
  if (outputs.length < 1 || outputs.length > SPEC_LIMITS.maxOutputs) throw new InputError(`spec needs 1 to ${SPEC_LIMITS.maxOutputs} outputs`);
  const nIn = inputs.length;
  const N = 2 ** nIn;

  if (def.type === 'expr') {
    if (!def.outputs || typeof def.outputs !== 'object') throw new InputError('expr definition needs an "outputs" object');
    const extra = Object.keys(def.outputs).filter((k) => !outputs.includes(k));
    if (extra.length) throw new InputError(`expression given for unknown output(s): ${extra.join(', ')}`);
    const used = new Set();
    const exprs = {};
    for (const o of outputs) {
      if (typeof def.outputs[o] !== 'string') throw new InputError(`missing expression for output '${o}'`);
      const ast = parseExpr(def.outputs[o], inputs);
      usedVars(ast, used);
      exprs[o] = def.outputs[o].trim().replace(/\s+/g, ' ');
    }
    inputs.forEach((n, i) => { if (!used.has(i)) warnings.push(`input '${n}' is not used by any output expression`); });
    def = { type: 'expr', outputs: exprs };
  } else if (def.type === 'table') {
    if (!Array.isArray(def.rows) || def.rows.length !== N) throw new InputError(`table needs exactly ${N} rows (2^${nIn})`);
    const max = 2 ** outputs.length;
    def.rows.forEach((r, i) => { if (!Number.isInteger(r) || r < 0 || r >= max) throw new InputError(`table row ${i} must be an integer in [0, ${max - 1}]`); });
    def = { type: 'table', rows: def.rows.slice() };
  } else if (def.type === 'compare') {
    const ops = ['<=', '<', '>=', '>', '==', '!='];
    if (!ops.includes(def.op)) throw new InputError(`compare op must be one of ${ops.join(' ')}`);
    checkField(def.left, nIn, 'left');
    if (def.right?.const !== undefined) {
      if (!Number.isInteger(def.right.const) || def.right.const < 0 || def.right.const >= 2 ** 16) throw new InputError('right.const must be an unsigned integer < 65536');
    } else checkField(def.right, nIn, 'right');
    if (outputs.length !== 1) throw new InputError('compare specs have exactly one output');
    def = { type: 'compare', op: def.op, left: { lsb: def.left.lsb, width: def.left.width }, right: def.right.const !== undefined ? { const: def.right.const } : { lsb: def.right.lsb, width: def.right.width } };
  } else if (def.type !== 'builtin') {
    throw new InputError(`unknown definition type '${def.type}' (use builtin, expr, table or compare)`);
  }

  const strList = (v, what) => {
    if (v === undefined) return [];
    if (!Array.isArray(v) || v.some((s) => typeof s !== 'string' || s.length > 500) || v.length > 50) throw new InputError(`${what} must be a list of short strings`);
    return v.slice();
  };
  const semantics = {};
  if (raw.inputSemantics !== undefined) {
    if (typeof raw.inputSemantics !== 'object' || Array.isArray(raw.inputSemantics)) throw new InputError('inputSemantics must be an object');
    for (const [k, v] of Object.entries(raw.inputSemantics)) {
      if (!inputs.includes(k) && !outputs.includes(k)) throw new InputError(`inputSemantics names unknown pin '${k}'`);
      if (typeof v !== 'string' || v.length > 500) throw new InputError(`inputSemantics.${k} must be a short string`);
      semantics[k] = v;
    }
  }
  const spec = {
    format: SPEC_FORMAT,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : (def.type === 'builtin' ? def.id : 'custom'),
    description: typeof raw.description === 'string' ? raw.description.slice(0, 1000) : '',
    kind: 'combinational',
    inputs: inputs.slice(),
    outputs: outputs.slice(),
    definition: def,
    inputSemantics: semantics,
    assumptions: strList(raw.assumptions, 'assumptions'),
  };
  return { spec, warnings };
}

/** Build a fast evaluator x -> BigInt output word for a normalized spec. */
export function compileSpec(spec) {
  const d = spec.definition;
  if (d.type === 'builtin') { const f = BUILTINS[d.id].f; return (x) => BigInt(f(x)); }
  if (d.type === 'table') return (x) => BigInt(d.rows[x]);
  if (d.type === 'expr') {
    const asts = spec.outputs.map((o) => parseExpr(d.outputs[o], spec.inputs));
    return (x) => asts.reduce((acc, a, j) => acc | (BigInt(evalExpr(a, x)) << BigInt(j)), 0n);
  }
  if (d.type === 'compare') {
    const field = (f) => (x) => (f.const !== undefined ? f.const : (x >> f.lsb) & ((1 << f.width) - 1));
    const L = field(d.left); const R = field(d.right);
    const cmp = { '<=': (a, b) => a <= b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '>': (a, b) => a > b, '==': (a, b) => a === b, '!=': (a, b) => a !== b }[d.op];
    return (x) => (cmp(L(x), R(x)) ? 1n : 0n);
  }
  throw new Error('unknown definition');
}

export async function specHash(spec) { return sha256Hex(canonicalJson(spec)); }

/** Full truth table of a spec (array of BigInt), for small specs only. */
export function specTable(spec) {
  const f = compileSpec(spec);
  return Array.from({ length: 2 ** spec.inputs.length }, (_, x) => f(x));
}

/** Human-readable labels for an input/output word. */
export function describeInput(spec, x) {
  return spec.inputs.map((n, i) => `${n}=${bit(x, i)}`).join(' ');
}
export function describeOutput(names, y) {
  const v = BigInt(y);
  return names.map((n, j) => `${n}=${Number((v >> BigInt(j)) & 1n)}`).join(' ');
}
