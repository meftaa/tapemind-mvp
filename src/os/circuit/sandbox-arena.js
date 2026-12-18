// General sandbox Arena for tapemind-policy/1 candidates (outside the owner-accepted Gate 2 scope,
// which stays on src/arena/arena.js). Correctness first: every candidate is decoded and simulated on
// every input against the spec; any failure fails closed. Only passing candidates are compared, on NAND
// count and logic depth by Pareto dominance. Advisory only: the winner still needs the Verifier, the
// Guardian and a named human. Fewer gates is not "better" by itself.
import { load, evalComb } from '../../core/tap02.js';
import { compileSpec } from '../../core/spec.js';
import { nandLogicDepth } from '../../arena/depth.js';
import { sha256 } from '../kernel/canon.js';

export const SANDBOX_ARENA = Object.freeze({ name: 'tapemind-os-sandbox-arena', version: '0.1.0', stage: 'SANDBOX ONLY — NOT TAPED OUT; outside the owner-accepted Gate 2 scope' });
export const SANDBOX_ARENA_MAX = 128;

export function evaluateCandidate(spec, bytes, { maxInputs = 12 } = {}) {
  const nIn = spec.inputs.length; const nOut = spec.outputs.length;
  const res = { netlistSha256: sha256(bytes), passed: false, checked: 0, total: 2 ** nIn, mismatches: 0, firstCounterexample: null, nandCount: null, logicDepth: null, error: null };
  if (nIn > maxInputs) { res.error = `more than ${maxInputs} inputs: not exhaustively checkable here`; return res; }
  let c;
  try { c = load(bytes, nIn, nOut); } catch (e) { res.error = `rejected: ${e.message}`; return res; }
  if (c.nState > 0 || c.counts.latch || c.counts.ref) { res.error = 'not NAND-only combinational'; return res; }
  const f = compileSpec(spec);
  for (let x = 0; x < res.total; x++) {
    const got = evalComb(c, x); const want = f(x);
    res.checked++;
    if (got !== want) { res.mismatches++; if (!res.firstCounterexample) res.firstCounterexample = { input: x, expected: Number(want), actual: Number(got) }; }
  }
  res.nandCount = c.counts.nand;
  res.logicDepth = nandLogicDepth(c);
  res.passed = res.mismatches === 0 && res.checked === res.total;
  return res;
}

const dominates = (a, b) => a.nandCount <= b.nandCount && a.logicDepth <= b.logicDepth && (a.nandCount < b.nandCount || a.logicDepth < b.logicDepth);

export function runSandboxArena(spec, candidates) {
  if (!Array.isArray(candidates) || candidates.length < 1) throw new RangeError('arena needs at least one candidate');
  if (candidates.length > SANDBOX_ARENA_MAX) throw new RangeError(`at most ${SANDBOX_ARENA_MAX} candidates per run`);
  const entries = candidates.map((c) => ({ id: String(c.id), ...evaluateCandidate(spec, c.bytes) }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const passing = entries.filter((e) => e.passed);
  const front = passing.filter((e) => !passing.some((o) => o !== e && dominates(o, e)));
  const distinct = new Map();
  for (const e of front) if (!distinct.has(e.netlistSha256)) distinct.set(e.netlistSha256, e);
  return {
    arena: SANDBOX_ARENA,
    spec: { name: spec.name, inputs: spec.inputs.length, outputs: spec.outputs.length },
    candidates: entries.map((e) => ({ ...e, status: e.passed ? 'PASSED_FULL_LOCAL_CHECK' : 'FAILED_CLOSED' })),
    passed: passing.length, failed: entries.length - passing.length,
    paretoFront: [...distinct.values()].map((e) => ({ id: e.id, nandCount: e.nandCount, logicDepth: e.logicDepth, netlistSha256: e.netlistSha256 })),
    advisoryPick: passing.length ? [...distinct.values()].sort((a, b) => a.nandCount - b.nandCount || a.logicDepth - b.logicDepth || (a.id < b.id ? -1 : 1))[0].id : null,
    rules: 'Correctness first (every input). Failing candidates are never ranked. Passing candidates are compared on NAND count and logic depth only; the advisory pick is the smallest on the Pareto front, ties broken by depth then id. Advisory: not a release decision.',
    promoted: false,
  };
}
