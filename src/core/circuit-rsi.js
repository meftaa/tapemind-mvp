// Role 35-compatible, proposal-only local circuit optimization.
// No mutation, network access or policy changes. A self-hash detects edits, not origin.
import { NETWORKS } from './networks.js';
import { canonicalJson, hexToBytes, bytesToHex, sha256Hex } from './hex.js';
import { compileSpec, normalizeSpec, specHash } from './spec.js';
import { REPORT_FORMAT, reportHash } from './report.js';
import { evalComb, load } from './tap02.js';
import { nandLogicDepth } from '../arena/depth.js';
import { encodeNandRecords } from '../candidate/compiler.js';

const bounded = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
const metrics = (c) => ({ gates: c.elements.length, depth: nandLogicDepth(c) });

// Fold symmetric duplicates first. TAP-02 requires the outputs at the tail,
// so keep each output record even if its logic appears earlier in the graph.
function simplify(c) {
  const base = 2 + c.nIn;
  const alias = Array.from({ length: base }, (_, i) => i);
  const lookup = new Map(),
    gates = [];
  for (const e of c.elements) {
    const [a, b] = e.ins.map((i) => alias[i]);
    const key = Math.min(a, b) + ':' + Math.max(a, b);
    if (e.firstOut < c.nSignals - c.nOut && lookup.has(key)) {
      alias.push(lookup.get(key));
    } else {
      const next = base + gates.length;
      alias.push(next);
      lookup.set(key, next);
      gates.push({ a, b });
    }
  }
  // Reverse reachability keeps the full fan-in cone of every output.
  const keep = new Set();
  for (let j = gates.length - 1; j >= 0; j--) {
    if (j >= gates.length - c.nOut || keep.has(base + j)) {
      keep.add(base + j);
      keep.add(gates[j].a);
      keep.add(gates[j].b);
    }
  }
  const index = alias.slice(0, base),
    result = [];
  gates.forEach(({ a, b }, i) => {
    if (!keep.has(i + base)) return;
    index[i + base] = base + result.length;
    result.push({ a: index[a], b: index[b] });
  });
  return encodeNandRecords(result);
}

export async function proposeRSI(options = {}) {
  const result = {
    format: 'tapemind-circuit-rsi/1',
    stage: 'LOCAL ONLY — NOT TAPED OUT',
    target: 'generator',
    status: 'REFUSED',
    checked: 0,
    before: null,
    after: null,
    candidate: null,
    warnings: [],
    automaticChanges: false,
    selfApproved: false,
    requires: ['red-team', 'guardian', 'named-human-approval'],
    scope: 'Structural NAND count and depth only. No cost, performance or deployment claim.',
  };
  const finish = async (status, summary) => {
    const body = { ...result, status, summary };
    return { ...body, proposalSha256: await sha256Hex(canonicalJson(body)) };
  };
  const refuse = (message) => finish('REFUSED', message);
  try {
    if (options.apply || (options.target !== undefined && options.target !== 'generator'))
      return refuse('Only local generator proposals are supported.');
    const { report: r, watch: w } = structuredClone({ report: options.report, watch: options.watch });
    if (
      r?.format !== REPORT_FORMAT ||
      r.mode !== 'live' ||
      r.result?.status !== 'VERIFIED_AGAINST_SPEC' ||
      r.reportSha256 !== (await reportHash(r))
    )
      return refuse('A complete verified live report with a matching digest is required.');
    const { subject, chain, circuit, netlist, method } = r;
    const network = NETWORKS[chain.key];
    if (
      !network?.live ||
      chain.reportedChainId !== network.chainId ||
      chain.expectedChainId !== network.chainId ||
      !bounded(chain.block.number, 1, Number.MAX_SAFE_INTEGER) ||
      !/^0x[0-9a-f]{64}$/i.test(chain.block.hash) ||
      !/^0x[0-9a-f]{40}$/i.test(subject.processor) ||
      !bounded(subject.circuitId, 1, Number.MAX_SAFE_INTEGER)
    )
      return refuse('Incomplete chain or subject evidence.');
    const { nIn, nOut } = circuit;
    if (
      !bounded(nIn, 1, 12) ||
      !bounded(nOut, 1, 32) ||
      circuit.nState !== 0 ||
      !netlist.hex ||
      netlist.hex.length > 8194
    )
      return refuse('Requires embedded stateless NAND logic with 1–12 inputs, 1–32 outputs and up to 4096 bytes.');
    const total = 2 ** nIn,
      cov = method.coverage,
      diff = method.differential;
    if (
      cov.method !== 'exhaustive-onchain-eval' ||
      cov.total !== total ||
      cov.checked !== total ||
      diff.status !== 'agree' ||
      diff.checked !== total ||
      diff.agreed !== total ||
      r.mismatchCount !== 0 ||
      r.counterexamples.length ||
      r.errors.length
    )
      return refuse('Full on-chain coverage and matching local replay are required.');
    const { spec } = normalizeSpec(r.spec.document);
    if (spec.inputs.length !== nIn || spec.outputs.length !== nOut || (await specHash(spec)) !== r.spec.sha256)
      return refuse('Specification mismatch.');
    const raw = hexToBytes(netlist.hex, { maxBytes: 4096 });
    if (raw.length !== netlist.bytes || (await sha256Hex(raw)) !== netlist.sha256)
      return refuse('Netlist digest mismatch.');
    result.basis = {
      reportSha256: r.reportSha256,
      chainId: network.chainId,
      block: chain.block.number,
      blockHash: chain.block.hash,
      processor: subject.processor,
      circuitId: subject.circuitId,
      netlistSha256: netlist.sha256,
      specSha256: r.spec.sha256,
    };
    result.warnings = r.warnings.slice();
    if (!w) result.warnings.push('No watcher supplied. This proposal concerns the recorded block only.');
    else {
      const o = w.observed;
      if (
        w.mode !== 'live' ||
        w.network !== chain.key ||
        w.target?.processor !== subject.processor ||
        w.target?.circuitId !== subject.circuitId ||
        !bounded(o?.blockNumber, chain.block.number, Number.MAX_SAFE_INTEGER) ||
        o.netlistSha256 !== netlist.sha256 ||
        !['OK', 'WARNING'].includes(w.overall) ||
        !w.checks.some((c) => c.id === 'netlist_hash' && c.state === 'OK') ||
        w.checks.some((c) => ['FAIL', 'UNKNOWN'].includes(c.state)) ||
        ['processorCodeHash', 'factoryImplementation', 'circuitImplementation'].some(
          (k) => !o[k] || o[k] !== r.implementation[k],
        )
      )
        return refuse('Watcher evidence is incomplete, inconsistent or shows drift. Reverify the circuit.');
      result.basis.watcher = { block: o.blockNumber, overall: w.overall };
      for (const c of w.checks) if (c.state === 'WARNING') result.warnings.push(c.label + ': ' + c.detail);
    }
    const source = load(raw, nIn, nOut);
    result.before = metrics(source);
    if (circuit.gateCount !== result.before.gates) return refuse('Gate count differs from the embedded netlist.');
    const bytes = simplify(source);
    const candidate = load(bytes, nIn, nOut);
    result.after = metrics(candidate);
    // Graph rewrite never sees reference outputs. Check all vectors independently.
    const reference = compileSpec(spec);
    for (let x = 0; x < total; x++) {
      const expected = reference(x),
        original = evalComb(source, x),
        proposed = evalComb(candidate, x);
      result.checked++;
      if (original !== expected || proposed !== expected) {
        result.counterexample = {
          input: x,
          expected: String(expected),
          original: String(original),
          proposed: String(proposed),
        };
        return refuse('Local replay disagrees with the declared specification.');
      }
    }
    if (result.after.gates >= result.before.gates || result.after.depth > result.before.depth)
      return finish('NO_GAIN', 'No smaller equivalent circuit found by duplicate sharing and dead gate removal.');
    result.candidate = { nIn, nOut, hex: bytesToHex(bytes), sha256: await sha256Hex(bytes) };
    return finish(
      'PROPOSED',
      'Remove redundant NAND gates. All ' +
        total +
        ' input combinations match the original and the specification.',
    );
  } catch {
    return refuse(
      'Incomplete or unsupported evidence. Only well-formed, self-contained NAND circuits are eligible.',
    );
  }
}
