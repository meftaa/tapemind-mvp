// Gate 3 controls admission to a read-only diagnostic. Human notes cannot grant permissions.
// Report and note hashes detect edits only. The live read repeats chain and circuit checks.
import { NETWORKS } from './networks.js';
import { REPORT_FORMAT, reportHash } from './report.js';
import {
  canonicalJson,
  hexToBytes,
  sha256Hex,
  parseUint,
  toQuantity,
} from './hex.js';
import { checkedAddress, checkHeader } from './public-inspector.js';
import { compileSpec, normalizeSpec, specHash } from './spec.js';
import { createSession } from './session.js';
import {
  bitsToInt,
  evalComb,
  intToBits,
  load,
  pack,
  unpackOutputStrict,
  DEFAULT_TOOL_LIMITS,
} from './tap02.js';

const rpc = 'https://bsc-rpc.publicnode.com';
const network = NETWORKS.bsc;
const dimensions = ['nIn', 'nOut', 'nState', 'gateCount'];
const sameShape = (a, b) => dimensions.every((k) => a?.[k] === b[k]);
const pinFields = [
  'factoryImplementation',
  'circuitImplementation',
  'processorCodeHash',
];
const digest = (x) => sha256Hex(canonicalJson(x));
function requireCheck(condition, message) {
  if (!condition) throw Error(message);
}
function watcherWarnings(w, r) {
  if (w == null) return ['No G1 observation. Pinned block only.'];
  const o = w.observed;
  const required = [
    'rpc_health',
    'block_freshness',
    'factory_registration',
    'circuit_info',
    'netlist_hash',
    ...pinFields,
  ];
  requireCheck(
    w.mode === 'live' &&
      w.network === 'bsc' &&
      ['OK', 'WARNING'].includes(w.overall) &&
      w.target?.processor === r.subject.processor &&
      w.target.circuitId === r.subject.circuitId &&
      Number.isSafeInteger(o?.blockNumber) &&
      o.blockNumber >= r.chain.block.number &&
      Number.isSafeInteger(o.blockTimestamp) &&
      o.blockTimestamp >= r.chain.block.timestamp &&
      o.blockTimestamp <= Date.now() / 1000 + 5 &&
      (o.blockHash === undefined ||
        (/^0x[0-9a-f]{64}$/i.test(o.blockHash) &&
          !/^0x0+$/.test(o.blockHash) &&
          (o.blockNumber !== r.chain.block.number ||
            o.blockHash === r.chain.block.hash))) &&
      sameShape(o.circuitInfo, r.circuit) &&
      (r.implementation.beaconOwner === undefined || o.beaconOwner === r.implementation.beaconOwner) &&
      o.netlistSha256 === r.netlist.sha256 &&
      pinFields.every((k) => o[k] === r.implementation[k]) &&
      Array.isArray(w.checks) &&
      new Set(w.checks.map((c) => c.id)).size === w.checks.length &&
      w.checks.some(
        (c) =>
          c.id === 'factory_seal' &&
          c.state === (r.implementation.factorySealed ? 'OK' : 'WARNING'),
      ) &&
      required.every((id) =>
        w.checks.some((c) => c.id === id && c.state === 'OK'),
      ) &&
      w.checks.every((c) =>
        ['OK', 'WARNING', 'NOT_OBSERVABLE'].includes(c.state),
      ) &&
      (w.overall === 'WARNING') === w.checks.some((c) => c.state === 'WARNING'),
    'Missing or inconsistent G1 evidence, drift or a failed observation.',
  );
  return w.checks
    .filter((c) => c.state === 'WARNING')
    .map((c) => c.label + ' · ' + c.detail);
}

export async function reviewEvidence(report, watch) {
  const result = {
    status: 'BLOCKED',
    release: 'BLOCKED',
    reasons: [],
    warnings: [],
    scope: 'Pinned BSC read only. No release authority.',
  };
  try {
    const { r, w } = structuredClone({ r: report, w: watch });
    requireCheck(
      r?.format === REPORT_FORMAT &&
        r.mode === 'live' &&
        r.result?.status === 'VERIFIED_AGAINST_SPEC' &&
        (await reportHash(r)) === r.reportSha256,
      'Verified live report with matching digest required.',
    );
    const { chain, subject, circuit, implementation: i, netlist, method } = r;
    requireCheck(
      chain?.key === 'bsc' &&
        chain.expectedChainId === 56 &&
        chain.reportedChainId === 56,
      'BSC chain 56 required.',
    );
    const b = checkHeader(chain.block, chain.block?.number);
    requireCheck(
      b.tag === toQuantity(b.number) &&
        checkedAddress(subject.processor) === subject.processor &&
        Number.isSafeInteger(subject.circuitId) &&
        subject.circuitId >= 1,
      'Invalid block tag or subject.',
    );
    requireCheck(
      i.factory === network.factory &&
        i.circuitBeacon === network.circuitBeacon &&
        typeof i.factorySealed === 'boolean' &&
        pinFields.every((k) => i[k + 'Listed'] === network[k]) &&
        checkedAddress(i.factoryImplementation) === i.factoryImplementation &&
        checkedAddress(i.circuitImplementation) === i.circuitImplementation &&
        /^0x[0-9a-f]{64}$/.test(i.processorCodeHash) &&
        new Set(r.checks.map((c) => c.id)).size === r.checks.length &&
        [
          [
            'factory_impl',
            i.factoryImplementation === network.factoryImplementation,
          ],
          [
            'circuit_impl',
            i.circuitImplementation === network.circuitImplementation,
          ],
          ['proxy_code', i.processorCodeHash === network.processorCodeHash],
          ['factory_sealed', i.factorySealed],
        ].every(([id, ok]) =>
          r.checks.some(
            (c) => c.id === id && c.status === (ok ? 'pass' : 'warn'),
          ),
        ) &&
        r.checks.every((c) => ['pass', 'warn'].includes(c.status)) &&
        [
          'chain_id',
          'freshness',
          'dimensions',
          'netlist_decode',
          'registered',
          'metadata_consistency',
          'spec_match',
          'differential',
        ].every((id) =>
          r.checks.some((c) => c.id === id && c.status === 'pass'),
        ),
      'Incomplete provenance or failed verification check.',
    );
    const { nIn, nOut } = circuit;
    requireCheck(
      Number.isInteger(nIn) &&
        nIn >= 0 &&
        nIn <= 12 &&
        Number.isInteger(nOut) &&
        nOut >= 1 &&
        nOut <= 30 &&
        circuit.nState === 0,
      'Unsupported circuit dimensions.',
    );
    const total = 2 ** nIn,
      diff = method.differential;
    requireCheck(
      method.coverage.method === 'exhaustive-onchain-eval' &&
        method.coverage.total === total &&
        method.coverage.checked === total &&
        diff.status === 'agree' &&
        diff.checked === total &&
        diff.agreed === total &&
        diff.disagreements.length === 0 &&
        !r.errors.length &&
        !r.counterexamples.length &&
        r.mismatchCount === 0,
      'Complete matching coverage required.',
    );
    const { spec } = normalizeSpec(r.spec.document);
    requireCheck(
      spec.inputs.length === nIn &&
        spec.outputs.length === nOut &&
        (await specHash(spec)) === r.spec.sha256,
      'Specification mismatch.',
    );
    requireCheck(
      Array.isArray(netlist.refs) &&
        netlist.refs.length <= 64 &&
        netlist.refs.every((x) => x.registered === true && x.nState === 0) &&
        /^0x[0-9a-f]{64}$/.test(netlist.sha256) &&
        Number.isSafeInteger(netlist.bytes) &&
        netlist.bytes > 0 &&
        netlist.bytes <= DEFAULT_TOOL_LIMITS.maxNetlistBytes,
      'Invalid netlist evidence.',
    );
    if (netlist.hex !== null) {
      const bytes = hexToBytes(netlist.hex, { maxBytes: 4096 });
      requireCheck(
        bytes.length === netlist.bytes &&
          (await sha256Hex(bytes)) === netlist.sha256,
        'Netlist mismatch.',
      );
    }
    const warnings = [...r.warnings, ...watcherWarnings(w, r)];
    for (const k of pinFields)
      if (
        i[k] !== network[k] &&
        !warnings.some((message) =>
          message.includes(
            {
              factoryImplementation: 'factory implementation',
              circuitImplementation: 'behind the beacon',
              processorCodeHash: 'proxy code hash',
            }[k],
          ),
        )
      )
        warnings.push(k + ' differs from deployment pin.');
    if (
      !i.factorySealed &&
      !warnings.some((message) => /not sealed|unsealed/i.test(message))
    )
      warnings.push('Factory seal not established.');
    if (Date.now() / 1000 - b.timestamp > network.staleAfterSeconds)
      warnings.push(
        'Historical block. This check cannot establish current state.',
      );
    return {
      ...result,
      status: 'OPEN_READ_ONLY',
      warnings,
      reportSha256: r.reportSha256,
      watchSha256: w ? await digest(w) : null,
      blockNumber: b.number,
      blockHash: b.hash,
      chainId: 56,
      processor: subject.processor,
      circuitId: subject.circuitId,
    };
  } catch (e) {
    result.reasons.push(
      e instanceof TypeError
        ? 'Incomplete evidence.'
        : e.message || 'Unsupported evidence.',
    );
    return result;
  }
}

async function admit(report, watch) {
  const result = await reviewEvidence(report, watch);
  requireCheck(result.status === 'OPEN_READ_ONLY', result.reasons.join(' '));
  return result;
}

export async function recordReview({
  report,
  watch,
  reviewer,
  decision,
  note = '',
} = {}) {
  requireCheck(
    ['HOLD', 'REVIEWED'].includes(decision),
    'Select REVIEWED or HOLD.',
  );
  requireCheck(
    typeof reviewer === 'string' &&
      reviewer.trim().length >= 1 &&
      reviewer.length <= 80 &&
      typeof note === 'string' &&
      note.length <= 1000 &&
      !/[\p{Cc}\p{Cf}]/u.test(reviewer),
    'Invalid reviewer or note.',
  );
  const basis = await admit(report, watch);
  const body = {
    ...basis,
    format: 'tapemind-local-review/1',
    reviewer: reviewer.trim(),
    decision,
    note: note.trim(),
    identity: 'Self-declared, unauthenticated',
    recordedAt: new Date().toISOString(),
  };
  return { ...body, reviewSha256: await digest(body) };
}

// Each referenced circuit is fetched once at the same block and checked against its report digest.
async function readCircuit(adapter, r) {
  const tag = r.chain.block.tag;
  const cache = new Map();
  async function fetchCircuit(cpu, id, info, sha) {
    requireCheck(await adapter.isCPU(cpu, tag), 'Unregistered processor.');
    const meta = await adapter.circuitInfo(cpu, id, tag);
    requireCheck(
      sameShape(meta, { ...info, gateCount: info.gateCount ?? meta.gateCount }),
      'Circuit dimensions changed.',
    );
    const bytes = await adapter.netlist(cpu, id, tag);
    requireCheck((await sha256Hex(bytes)) === sha, 'Pinned netlist mismatch.');
    return { bytes, meta };
  }
  const root = await fetchCircuit(
    r.subject.processor,
    r.subject.circuitId,
    r.circuit,
    r.netlist.sha256,
  );
  requireCheck(root.bytes.length === r.netlist.bytes, 'Invalid netlist size.');
  for (const ref of r.netlist.refs) {
    const key = ref.cpu + '#' + ref.id;
    requireCheck(
      !cache.has(key) &&
        checkedAddress(ref.cpu) === ref.cpu &&
        /^[0-9]{1,78}$/.test(ref.id),
      'Invalid REF target.',
    );
    cache.set(
      key,
      await fetchCircuit(ref.cpu, BigInt(ref.id), ref, ref.netlistSha256),
    );
  }
  const visited = new Set();
  function build(entry, depth) {
    requireCheck(
      entry && depth <= DEFAULT_TOOL_LIMITS.maxRefDepth && !entry.loading,
      'Missing, recursive or deep REF.',
    );
    if (entry.circuit) return entry.circuit;
    entry.loading = true;
    const { bytes, meta } = entry;
    const circuit = load(
      bytes,
      meta.nIn,
      meta.nOut,
      (cpu, id) => {
        const key = cpu + '#' + id;
        visited.add(key);
        return build(cache.get(key), depth + 1);
      },
      DEFAULT_TOOL_LIMITS,
      depth,
    );
    requireCheck(
      circuit.nState === 0 && circuit.nGates === meta.gateCount,
      'Decoded circuit differs from metadata.',
    );
    entry.loading = false;
    return (entry.circuit = circuit);
  }
  const circuit = build(root, 0);
  requireCheck(visited.size === cache.size, 'Unexpected REF evidence.');
  return circuit;
}

export async function shadowEval({
  report,
  watch,
  input,
  signal,
  fetchImpl = globalThis.fetch,
} = {}) {
  signal?.throwIfAborted();
  const { r, w } = structuredClone({ r: report, w: watch });
  const basis = await admit(r, w);
  const { nIn, nOut } = r.circuit;
  const x = parseUint(input, { name: 'Circuit input', max: 2 ** nIn - 1 });
  const { adapter } = createSession({
    network: 'bsc',
    rpcUrl: rpc,
    signal,
    fetchImpl: (url, init) =>
      fetchImpl(url, {
        ...init,
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      }),
  });
  const b = r.chain.block;
  async function checkPin() {
    requireCheck((await adapter.chainId()) === 56, 'Expected BSC chain 56.');
    const current = checkHeader(await adapter.block(b.number), b.number);
    requireCheck(
      current.hash === b.hash && current.timestamp === b.timestamp,
      'Block differs from pinned report.',
    );
  }
  await checkPin();
  const circuit = await readCircuit(adapter, r);
  const local = evalComb(circuit, x);
  const expected = compileSpec(normalizeSpec(r.spec.document).spec)(x);
  const [reply] = await adapter.evalMany(
    basis.processor,
    basis.circuitId,
    [pack(intToBits(x, nIn))],
    b.tag,
  );
  requireCheck(reply?.ok, 'Pinned evaluation unavailable.');
  const output = unpackOutputStrict(reply.bytes, nOut);
  requireCheck(output.ok, 'Invalid circuit output.');
  const observed = bitsToInt(output.bits);
  await checkPin();
  signal?.throwIfAborted();
  const match = local === expected && expected === observed;
  const body = {
    ...basis,
    format: 'tapemind-shadow-read/1',
    rpc,
    status: match ? 'MATCH' : 'MISMATCH',
    reasons: match
      ? []
      : ['Pinned evaluation, local replay and specification disagree.'],
    input: x,
    expected: String(expected),
    local: String(local),
    observed: String(observed),
    checkedAt: new Date().toISOString(),
  };
  const shadowSha256 = await digest(body);
  signal?.throwIfAborted();
  return { ...body, shadowSha256 };
}
