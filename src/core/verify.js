// The verifier. Deterministic; no LLM is involved in any verdict.
//
// verifyCircuit() reads one circuit through a read-only adapter at ONE pinned block, evaluates it
// on-chain for every input (or a labelled sample), compares each output with the declared spec,
// and cross-checks the on-chain outputs against a local TAP-02 simulation of the fetched netlist.
//
// Fail-closed rule: status VERIFIED_AGAINST_SPEC is returned only if every required check passed.

import { bytesToHex, normalizeAddress, parseUint, sha256Hex, toQuantity } from './hex.js';
import { compileSpec, describeInput, describeOutput, specHash } from './spec.js';
import { bitsToInt, DEFAULT_TOOL_LIMITS, decode, evalComb, IllFormedError, LimitError, load, pack, intToBits, refTargets, TAP02_VERSION, unpackOutputStrict } from './tap02.js';

export const APP = Object.freeze({ name: 'TapeMind Verifier', version: '0.1.0' });

export const STATUS = Object.freeze({
  VERIFIED: 'VERIFIED_AGAINST_SPEC',
  MISMATCH: 'MISMATCH',
  PARTIAL: 'PARTIAL_SAMPLED',
  UNKNOWN: 'UNKNOWN',
  UNSUPPORTED: 'UNSUPPORTED',
  RPC_ERROR: 'RPC_ERROR',
  MOCK: 'MOCK_DATA',
  LOCAL: 'LOCAL_SIMULATION_ONLY',
});

export const STATUS_LABEL = Object.freeze({
  VERIFIED_AGAINST_SPEC: 'VERIFIED AGAINST SPEC',
  MISMATCH: 'MISMATCH',
  PARTIAL_SAMPLED: 'PARTIAL / SAMPLED',
  UNKNOWN: 'UNKNOWN',
  UNSUPPORTED: 'UNSUPPORTED',
  RPC_ERROR: 'RPC ERROR',
  MOCK_DATA: 'MOCK DATA',
  LOCAL_SIMULATION_ONLY: 'LOCAL SIMULATION ONLY',
});

export const DISCLAIMER = 'This tool checks stated properties under stated assumptions. It does not guarantee that a policy is correct, external data is true, or an application/wallet is secure.';

export const VERIFY_LIMITS = Object.freeze({ defaultMaxInputs: 10, hardMaxInputs: 12, maxSamples: 512, maxCounterexamples: 50 });

/** Small deterministic PRNG (mulberry32) for reproducible samples. */
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Sample set: boundary vectors first (all 0, all 1, single bits), then seeded random, no repeats. */
export function sampleInputs(nIn, count, seed) {
  const N = 2 ** nIn;
  const set = new Set([0, N - 1]);
  for (let i = 0; i < nIn && set.size < count; i++) { set.add(2 ** i); set.add((N - 1) - 2 ** i); }
  const r = prng(seed);
  let guard = 0;
  while (set.size < Math.min(count, N) && guard++ < count * 20) set.add(Math.floor(r() * N));
  return [...set].slice(0, count).sort((a, b) => a - b);
}

function check(id, label, status, detail, source) { return { id, label, status, detail, ...(source ? { source } : {}) }; }

function rpcKind(e) { return e?.kind ?? (e?.name === 'InputError' ? 'input' : 'internal'); }

/**
 * Fetch a circuit's REF closure (bounded) and load it with TAP-02 semantics.
 * Returns { circuit } or { error } (never throws for netlist problems).
 */
async function loadWithRefs(adapter, rootBytes, info, block, limits, refsOut) {
  const cache = new Map();
  async function fetchSub(cpu, id, depth) {
    const key = `${cpu}#${id}`;
    if (cache.has(key)) return;
    if (depth > limits.maxRefDepth) throw new LimitError(`REF nesting deeper than ${limits.maxRefDepth}`);
    if (cache.size >= 64) throw new LimitError('more than 64 distinct REF targets');
    const registered = await adapter.isCPU(cpu, block);
    if (!registered) { cache.set(key, null); refsOut.push({ cpu, id: id.toString(), registered: false }); return; }
    const sInfo = await adapter.circuitInfo(cpu, id, block);
    const sBytes = await adapter.netlist(cpu, id, block);
    const entry = { info: sInfo, bytes: sBytes, circuit: null };
    cache.set(key, entry);
    refsOut.push({ cpu, id: id.toString(), registered: true, nIn: sInfo.nIn, nOut: sInfo.nOut, nState: sInfo.nState, netlistSha256: await sha256Hex(sBytes) });
    for (const t of refTargets(decode(sBytes, sInfo.nIn, limits))) await fetchSub(t.cpu, t.id, depth + 1);
  }
  const top = decode(rootBytes, info.nIn, limits);
  for (const t of refTargets(top)) await fetchSub(t.cpu, t.id, 1);
  // Build bottom-up via a recursive resolver.
  const resolve = (cpu, id, depth = 1) => {
    const e = cache.get(`${cpu}#${id}`);
    if (!e) return null;
    if (!e.circuit) e.circuit = load(e.bytes, e.info.nIn, e.info.nOut, (c2, i2) => resolve(c2, i2, depth + 1), limits, depth);
    return e.circuit;
  };
  return load(rootBytes, info.nIn, info.nOut, (c, i) => resolve(c, i), limits, 0);
}

/**
 * @param {object} p
 *  adapter, network, processor, circuitId, spec (normalized), specWarnings,
 *  options: { maxInputs, sample: {count, seed} | null, signal, onProgress, limits }
 *  now: () => ms
 */
export async function verifyCircuit(p) {
  const started = (p.now ?? Date.now)();
  const network = p.network;
  const mode = network.live ? 'live' : 'mock';
  const options = p.options ?? {};
  const limits = { ...DEFAULT_TOOL_LIMITS, ...(options.limits ?? {}) };
  const maxInputs = Math.min(options.maxInputs ?? VERIFY_LIMITS.defaultMaxInputs, VERIFY_LIMITS.hardMaxInputs);
  const progress = options.onProgress ?? (() => {});
  const checks = [];
  const warnings = [...(p.specWarnings ?? []).map((w) => `spec: ${w}`)];
  const errors = [];
  const r = {
    mode,
    network: { key: network.key, name: network.name, expectedChainId: network.chainId, rpc: p.adapter.rpc.displayUrl, rpcSource: network.rpcSource, addressSource: network.addressSource, evidence: network.evidence },
    subject: { processor: null, circuitId: null },
    spec: { name: p.spec.name, hash: await specHash(p.spec), normalized: p.spec },
    block: null,
    chainId: null,
    circuit: null,
    netlist: null,
    implementation: null,
    coverage: { method: 'none', checked: 0, total: null, description: 'Nothing was checked.' },
    counterexamples: [],
    mismatchCount: 0,
    differential: { status: 'not_run', checked: 0, disagreements: [] },
    checks, warnings, errors,
    status: null,
    reason: null,
    startedAt: new Date(started).toISOString(),
  };
  const finish = (status, reason) => {
    r.underlyingStatus = status;
    if (mode === 'mock') { r.status = STATUS.MOCK; r.mockOutcome = status; r.reason = `MOCK DATA, not a chain verification. With these fixtures the outcome would be ${STATUS_LABEL[status]}: ${reason}`; }
    else { r.status = status; r.reason = reason; }
    r.statusLabel = STATUS_LABEL[r.status];
    r.finishedAt = new Date((p.now ?? Date.now)()).toISOString();
    r.rpcStats = { ...p.adapter.rpc.stats };
    return r;
  };
  const fail = (e, stage) => {
    const kind = rpcKind(e);
    errors.push({ stage, kind, message: String(e?.message ?? e) });
    if (kind === 'aborted') return finish(STATUS.UNKNOWN, `Verification was cancelled during ${stage}.`);
    if (['transport', 'timeout', 'http', 'rate_limited', 'rpc', 'malformed', 'budget', 'refused'].includes(kind)) {
      return finish(STATUS.RPC_ERROR, `${stage} failed: ${e.message}`);
    }
    if (kind === 'input') return finish(STATUS.UNSUPPORTED, `Invalid input: ${e.message}`);
    return finish(STATUS.UNKNOWN, `${stage} failed: ${e?.message ?? e}`);
  };

  // ---- inputs ----
  let processor, circuitId;
  try {
    processor = normalizeAddress(p.processor);
    circuitId = parseUint(p.circuitId, { name: 'circuit ID', min: 1, max: 2 ** 53 - 1 });
  } catch (e) { return fail(e, 'input validation'); }
  r.subject = { processor, circuitId };
  const { adapter } = p;

  // ---- chain identity and pinned block ----
  let block, blockTag;
  try {
    progress({ stage: 'chain', message: 'Checking chain ID' });
    r.chainId = await adapter.chainId();
    if (r.chainId !== network.chainId) {
      checks.push(check('chain_id', 'Chain ID', 'fail', `node reports chain ${r.chainId}, expected ${network.chainId}`));
      return finish(STATUS.RPC_ERROR, `Wrong chain: the RPC node reports chain ID ${r.chainId}, but ${network.name} is ${network.chainId}. Nothing else was read.`);
    }
    checks.push(check('chain_id', 'Chain ID', 'pass', `eth_chainId = ${r.chainId}`));
    const bn = await adapter.blockNumber();
    blockTag = toQuantity(bn);
    block = await adapter.block(bn);
    r.block = { number: block.number, timestamp: block.timestamp, time: new Date(block.timestamp * 1000).toISOString(), hash: block.hash, tag: blockTag };
    const age = Math.floor(started / 1000) - block.timestamp;
    r.block.ageSeconds = age;
    if (age > network.staleAfterSeconds) {
      checks.push(check('freshness', 'Block freshness', 'fail', `pinned block is ${age}s old (limit ${network.staleAfterSeconds}s)`));
      return finish(STATUS.UNKNOWN, `The node's latest block is ${age} seconds old, so its data may be stale. No verdict is given.`);
    }
    checks.push(check('freshness', 'Block freshness', 'pass', `pinned block ${block.number}, ${Math.max(age, 0)}s old`));
  } catch (e) { return fail(e, 'chain identity'); }

  // ---- implementation / provenance state ----
  try {
    progress({ stage: 'provenance', message: 'Reading processor registration and implementation state' });
    const registered = await adapter.isCPU(processor, blockTag);
    checks.push(check('registered', 'Processor registered with factory', registered ? 'pass' : 'fail', `factory ${network.factory}.isCPU(${processor}) = ${registered}`, 'TapeKit SPEC B.1'));
    if (!registered) return finish(STATUS.UNSUPPORTED, `${processor} is not a processor registered with the configured TapeOut factory on ${network.name}.`);
    const [factoryImpl, sealed, beaconImpl, codeHash] = [
      await adapter.implementationSlot(network.factory, blockTag),
      await adapter.factoryIsSealed(blockTag),
      await adapter.beaconImplementation(blockTag),
      await adapter.codeHash(processor, blockTag),
    ];
    r.implementation = {
      factory: network.factory, factoryImplementation: factoryImpl, factoryImplementationListed: network.factoryImplementation, factorySealed: sealed,
      circuitBeacon: network.circuitBeacon, circuitImplementation: beaconImpl, circuitImplementationListed: network.circuitImplementation,
      processorCodeHash: codeHash, processorCodeHashListed: network.processorCodeHash, source: network.addressSource,
    };
    const implOk = beaconImpl === network.circuitImplementation;
    const codeOk = codeHash === network.processorCodeHash;
    const facOk = factoryImpl === network.factoryImplementation;
    checks.push(check('circuit_impl', 'Circuit implementation matches pinned list', implOk ? 'pass' : 'warn', `beacon.implementation() = ${beaconImpl}; listed ${network.circuitImplementation}`));
    checks.push(check('proxy_code', 'Processor proxy code hash matches pinned list', codeOk ? 'pass' : 'warn', `keccak256(code) = ${codeHash}; listed ${network.processorCodeHash}`));
    checks.push(check('factory_impl', 'Factory implementation matches pinned list', facOk ? 'pass' : 'warn', `ERC-1967 slot = ${factoryImpl}; listed ${network.factoryImplementation}`));
    if (network.key === 'bsc') {
      const owner = await adapter.beaconOwner(blockTag);
      r.implementation.beaconOwner = owner;
      checks.push(check('beacon_owner','Beacon owner matches factory',owner === network.factory ? 'pass' : 'warn',owner));
      if (owner !== network.factory) warnings.push('The beacon owner differs from the factory required by TAP-10. Upgrade authority is not established.');
      checks.push(check('factory_sealed','Factory seal flag',sealed ? 'pass' : 'warn',sealed ? 'isSealed() = 1' : 'Seal not established. This flag alone does not identify upgrade authority.'));
    } else checks.push(check('factory_sealed', 'Factory sealed (no further upgrades)', sealed ? 'pass' : 'warn', sealed ? 'isSealed() = true' : 'isSealed() = false: the factory owner can still upgrade circuit code'));
    if (!implOk) warnings.push('The circuit implementation behind the beacon differs from the pinned TAP list. TAP-02 semantics have not been reviewed for this code; the result describes behaviour at the pinned block only.');
    if (!codeOk) warnings.push('The processor proxy code hash differs from the pinned TAP list.');
    if (!facOk) warnings.push('The factory implementation differs from the pinned TAP list (the factory has been upgraded or the list is out of date).');
    if (!sealed && network.key === 'bsc') warnings.push('Factory unsealed at this block. Recheck the deployment before use.');
    else if (!sealed) warnings.push('The TapeOut factory is not sealed. Processor code can be upgraded after this check, so this result is valid for the pinned block only.');
  } catch (e) {
    if (['revert', 'malformed'].includes(rpcKind(e))) {
      checks.push(check('implementation', 'Implementation state', 'unknown', e.message));
      errors.push({ stage: 'implementation state', kind: rpcKind(e), message: e.message });
      return finish(STATUS.UNKNOWN, `Implementation/registration state could not be read (${e.message}). Without it no verdict is given.`);
    }
    return fail(e, 'implementation state');
  }

  // ---- circuit metadata and netlist ----
  let info, netBytes;
  try {
    progress({ stage: 'metadata', message: 'Reading circuitInfo and netlist' });
    try { info = await adapter.circuitInfo(processor, circuitId, blockTag); }
    catch (e) {
      if (rpcKind(e) === 'revert') return finish(STATUS.UNSUPPORTED, `circuitInfo(${circuitId}) reverted (${e.reason ?? e.message}): the circuit does not exist on this processor.`);
      throw e;
    }
    r.circuit = { ...info };
    try { r.circuit.processorName = await adapter.processorName(processor, blockTag); } catch { r.circuit.processorName = null; }
    try { r.circuit.owner = await adapter.ownerOf(processor, circuitId, blockTag); } catch { r.circuit.owner = null; }
    netBytes = await adapter.netlist(processor, circuitId, blockTag);
    r.netlist = { bytes: netBytes.length, sha256: await sha256Hex(netBytes), hex: netBytes.length <= 4096 ? bytesToHex(netBytes) : null, hashNote: 'SHA-256 of the raw bytes returned by netlist(id) at the pinned block. REF sub-circuits are hashed separately under refs.' };
  } catch (e) { return fail(e, 'circuit metadata'); }

  // ---- local TAP-02 load (decode + well-formedness + REF closure) ----
  let local = null;
  const refs = [];
  try {
    progress({ stage: 'netlist', message: 'Decoding netlist with TAP-02 rules' });
    local = await loadWithRefs(adapter, netBytes, info, blockTag, limits, refs);
    r.netlist.decoded = { nand: local.counts.nand, latch: local.counts.latch, ref: local.counts.ref, nState: local.nState, gatesIncludingRefs: local.nGates, tap02: TAP02_VERSION };
    r.netlist.refs = refs;
    const metaOk = local.nState === info.nState && local.nGates === info.gateCount;
    checks.push(check('netlist_decode', 'Netlist decodes and is well-formed (TAP-02 §3)', 'pass', `${local.counts.nand} NAND, ${local.counts.latch} LATCH, ${local.counts.ref} REF`));
    checks.push(check('metadata_consistency', 'circuitInfo matches decoded netlist', metaOk ? 'pass' : 'fail', `circuitInfo nState=${info.nState}, gateCount=${info.gateCount}; decoded nState=${local.nState}, gates=${local.nGates}`));
    if (!metaOk) { warnings.push('circuitInfo does not match the decoded netlist; the netlist cannot be trusted as a description of this circuit.'); local = null; }
  } catch (e) {
    if (e instanceof IllFormedError || e instanceof LimitError) {
      checks.push(check('netlist_decode', 'Netlist decodes and is well-formed (TAP-02 §3)', e instanceof LimitError ? 'unknown' : 'fail', e.message));
      warnings.push(`Local TAP-02 simulation unavailable: ${e.message}`);
      r.netlist.refs = refs;
      local = null;
    } else return fail(e, 'netlist REF closure');
  }

  // ---- support checks ----
  if (info.nState > 0) {
    r.coverage = { method: 'none', checked: 0, total: null, description: 'Unsupported: stateful circuit (LATCH state). Spec verification via step() is not implemented in this MVP.' };
    return finish(STATUS.UNSUPPORTED, `Circuit has ${info.nState} state bit(s). eval() rejects stateful circuits ("has latch: use step"), and sequential specs are not supported yet. Nothing was verified.`);
  }
  if (p.spec.inputs.length !== info.nIn || p.spec.outputs.length !== info.nOut) {
    checks.push(check('dimensions', 'Spec dimensions match circuit', 'fail', `spec ${p.spec.inputs.length} in / ${p.spec.outputs.length} out; circuit ${info.nIn} in / ${info.nOut} out`));
    r.coverage = { method: 'none', checked: 0, total: 2 ** Math.min(info.nIn, 52), description: 'No inputs evaluated: dimensions differ.' };
    return finish(STATUS.MISMATCH, `Dimension mismatch: the spec declares ${p.spec.inputs.length} inputs and ${p.spec.outputs.length} outputs, the circuit has ${info.nIn} inputs and ${info.nOut} outputs.`);
  }
  checks.push(check('dimensions', 'Spec dimensions match circuit', 'pass', `${info.nIn} in / ${info.nOut} out`));

  const N = 2 ** info.nIn;
  let vectors;
  let sampled = false;
  if (info.nIn > maxInputs) {
    if (!options.sample) {
      r.coverage = { method: 'none', checked: 0, total: N, description: `Unsupported: ${info.nIn} inputs (${N} combinations) is above the exhaustive limit of ${maxInputs} inputs.` };
      return finish(STATUS.UNSUPPORTED, `The circuit has ${info.nIn} inputs; exhaustive checking is limited to ${maxInputs} inputs (${2 ** maxInputs} calls) to respect public RPC limits. Enable sampling for a labelled partial check.`);
    }
    const count = Math.min(parseUint(options.sample.count ?? 64, { name: 'sample count', min: 1, max: VERIFY_LIMITS.maxSamples }), N);
    const seed = parseUint(options.sample.seed ?? 1, { name: 'sample seed', min: 0, max: 2 ** 31 });
    vectors = sampleInputs(info.nIn, count, seed);
    sampled = true;
    r.coverage = { method: 'sampled-onchain-eval', checked: 0, total: N, seed, description: '' };
  } else {
    vectors = Array.from({ length: N }, (_, x) => x);
    r.coverage = { method: 'exhaustive-onchain-eval', checked: 0, total: N, description: '' };
  }

  // ---- the sweep ----
  const expected = compileSpec(p.spec);
  const outMask = (1n << BigInt(info.nOut)) - 1n;
  let checked = 0;
  let agreeLocal = 0;
  let sweepError = null;
  const batch = Math.max(1, options.chunk ?? 32);
  progress({ stage: 'sweep', message: `Evaluating ${vectors.length} input combination(s) on-chain`, done: 0, total: vectors.length });
  for (let i = 0; i < vectors.length && !sweepError; i += batch) {
    const chunk = vectors.slice(i, i + batch);
    let res;
    try { res = await adapter.evalMany(processor, circuitId, chunk.map((x) => pack(intToBits(x, info.nIn))), blockTag); }
    catch (e) { sweepError = e; break; }
    for (let k = 0; k < chunk.length; k++) {
      const x = chunk[k];
      const rr = res[k];
      if (!rr.ok) { sweepError = rr.error; break; }
      const u = unpackOutputStrict(rr.bytes, info.nOut);
      if (!u.ok) { sweepError = Object.assign(new Error(`malformed eval output for input ${x}: ${u.reason}`), { kind: 'malformed' }); break; }
      const got = bitsToInt(u.bits);
      const want = expected(x) & outMask;
      checked++;
      if (got !== want) {
        r.mismatchCount++;
        if (r.counterexamples.length < VERIFY_LIMITS.maxCounterexamples) {
          r.counterexamples.push({ input: x, inputBits: describeInput(p.spec, x), expected: want.toString(), expectedBits: describeOutput(p.spec.outputs, want), actual: got.toString(), actualBits: describeOutput(p.spec.outputs, got) });
        }
      }
      if (local) {
        const sim = evalComb(local, x);
        if (sim === got) agreeLocal++;
        else if (r.differential.disagreements.length < VERIFY_LIMITS.maxCounterexamples) r.differential.disagreements.push({ input: x, onchain: got.toString(), localSimulation: sim.toString() });
      }
    }
    progress({ stage: 'sweep', message: `Evaluated ${checked} of ${vectors.length}`, done: checked, total: vectors.length });
  }
  r.coverage.checked = checked;
  if (local) r.differential = { status: agreeLocal === checked && checked > 0 ? 'agree' : (checked === 0 ? 'not_run' : 'disagree'), checked, agreed: agreeLocal, disagreements: r.differential.disagreements };
  else r.differential = { status: 'unavailable', checked: 0, disagreements: [], reason: 'netlist could not be simulated locally' };

  const describeCoverage = () => {
    if (sampled) return `Sampled only: ${checked} of ${N} input combinations (boundary vectors + seeded random, seed ${r.coverage.seed}) evaluated on-chain at block ${block.number}.`;
    if (checked === N) return `Exhaustive: all ${N} input combinations evaluated on-chain at block ${block.number}.`;
    return `Incomplete: ${checked} of ${N} input combinations evaluated on-chain before the sweep stopped.`;
  };
  r.coverage.description = describeCoverage();

  // A definite counterexample is a definite mismatch, even if the sweep stopped later.
  if (r.mismatchCount > 0) {
    checks.push(check('spec_match', 'On-chain outputs match spec', 'fail', `${r.mismatchCount} of ${checked} checked inputs differ`));
    if (sweepError) errors.push({ stage: 'eval sweep', kind: rpcKind(sweepError), message: sweepError.message });
    return finish(STATUS.MISMATCH, `The circuit's on-chain outputs differ from the spec on ${r.mismatchCount} of ${checked} checked inputs${sweepError ? ' (sweep stopped early: ' + sweepError.message + ')' : ''}.`);
  }
  if (sweepError) {
    const kind = rpcKind(sweepError);
    checks.push(check('spec_match', 'On-chain outputs match spec', 'unknown', `sweep stopped after ${checked} inputs`));
    if (kind === 'revert') {
      errors.push({ stage: 'eval sweep', kind, message: sweepError.message });
      return finish(STATUS.UNKNOWN, `eval() reverted (${sweepError.reason ?? sweepError.message}) after ${checked} inputs. No verdict is given.`);
    }
    return fail(sweepError, `eval sweep (after ${checked} of ${vectors.length} inputs)`);
  }
  checks.push(check('spec_match', 'On-chain outputs match spec', 'pass', `${checked} of ${checked} checked inputs match`));
  const diffOk = r.differential.status === 'agree';
  checks.push(check('differential', 'Local TAP-02 simulation of fetched netlist agrees with on-chain eval()', diffOk ? 'pass' : (r.differential.status === 'disagree' ? 'fail' : 'unknown'), diffOk ? `${agreeLocal}/${checked} agree` : (r.differential.reason ?? `${checked - agreeLocal} disagreement(s)`)));

  if (sampled) return finish(STATUS.PARTIAL, `No counterexample in ${checked} sampled inputs out of ${N}. This is not a proof: ${N - checked} combinations were not checked.`);
  if (!diffOk) {
    return finish(STATUS.UNKNOWN, `On-chain eval() matched the spec on all ${N} inputs, but the netlist returned by netlist(${circuitId}) ${r.differential.status === 'disagree' ? 'simulates differently from the on-chain outputs' : 'could not be simulated locally'}, so the netlist hash cannot be bound to the verified behaviour. No verdict is given.`);
  }
  return finish(STATUS.VERIFIED, `All ${N} input combinations match the spec on-chain at block ${block.number}, and a local TAP-02 simulation of the netlist (sha256 ${r.netlist.sha256.slice(0, 18)}…) reproduces every output.`);
}

/** Local-only check of a pasted netlist against a spec. Never reported as a chain verification. */
export async function verifyNetlistLocally({ netlistBytes, nIn, nOut, spec, specWarnings = [], limits = DEFAULT_TOOL_LIMITS, maxInputs = 16 }) {
  const r = {
    mode: 'local', status: STATUS.LOCAL, statusLabel: STATUS_LABEL.LOCAL_SIMULATION_ONLY,
    spec: { name: spec.name, hash: await specHash(spec), normalized: spec },
    netlist: { bytes: netlistBytes.length, sha256: await sha256Hex(netlistBytes), hex: netlistBytes.length <= 4096 ? bytesToHex(netlistBytes) : null },
    coverage: { method: 'local-simulation', checked: 0, total: null, description: '' },
    counterexamples: [], mismatchCount: 0, warnings: specWarnings.map((w) => `spec: ${w}`), errors: [], checks: [],
    startedAt: new Date().toISOString(),
  };
  let c;
  try { c = load(netlistBytes, nIn, nOut, null, limits); }
  catch (e) { r.localOutcome = STATUS.UNSUPPORTED; r.reason = `Netlist rejected: ${e.message}`; r.coverage.description = 'Local simulation only: netlist rejected before simulation.'; return r; }
  r.netlist.decoded = { nand: c.counts.nand, latch: c.counts.latch, ref: c.counts.ref, nState: c.nState, gatesIncludingRefs: c.nGates, tap02: TAP02_VERSION };
  if (c.nState > 0) { r.localOutcome = STATUS.UNSUPPORTED; r.reason = 'Stateful netlist: not supported for spec checks.'; r.coverage.description = 'Local simulation only: not run (stateful).'; return r; }
  if (spec.inputs.length !== nIn || spec.outputs.length !== nOut) { r.localOutcome = STATUS.MISMATCH; r.reason = 'Spec dimensions differ from netlist dimensions.'; r.coverage.description = 'Local simulation only: not run (dimension mismatch).'; return r; }
  if (nIn > maxInputs) { r.localOutcome = STATUS.UNSUPPORTED; r.reason = `More than ${maxInputs} inputs.`; return r; }
  const f = compileSpec(spec);
  const N = 2 ** nIn;
  for (let x = 0; x < N; x++) {
    const got = evalComb(c, x); const want = f(x);
    if (got !== want) { r.mismatchCount++; if (r.counterexamples.length < VERIFY_LIMITS.maxCounterexamples) r.counterexamples.push({ input: x, inputBits: describeInput(spec, x), expected: want.toString(), expectedBits: describeOutput(spec.outputs, want), actual: got.toString(), actualBits: describeOutput(spec.outputs, got) }); }
  }
  r.coverage = { method: 'local-simulation', checked: N, total: N, description: `Local simulation only: all ${N} input combinations of the pasted netlist simulated with TAP-02 rules. No chain was read; this says nothing about any deployed circuit.` };
  r.localOutcome = r.mismatchCount ? STATUS.MISMATCH : STATUS.VERIFIED;
  r.reason = r.mismatchCount ? `Local simulation differs from the spec on ${r.mismatchCount} of ${N} inputs.` : `Local simulation matches the spec on all ${N} inputs. This is not an on-chain verification.`;
  r.finishedAt = new Date().toISOString();
  return r;
}
