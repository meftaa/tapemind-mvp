// Scoped to a local review artifact only. These consistency checks do not
// authenticate saved reports. Call only with the current in-process RPC run.
import { NETWORKS, LIVE_EXAMPLES } from './networks.js';
import { REPORT_FORMAT, reportHash } from './report.js';
import { STATUS, verifyNetlistLocally } from './verify.js';
import { canonicalJson, sha256Hex, hexToBytes, toQuantity } from './hex.js';
import { EXAMPLE_SPECS } from './examples.js';
import { normalizeSpec, specHash } from './spec.js';
import { runArena, builtinArenaCandidates } from '../arena/arena.js';

const chain = Object.freeze({ ...NETWORKS.bsc });
const target = LIVE_EXAMPLES.find(
  (r) => r.network === 'bsc' && r.circuitId === 3151,
);
const endpoints = [chain.defaultRpc, 'https://bsc-rpc.publicnode.com'];
// Independent local regression anchor from examples/live/live-bsc-3151.json.
const netHash =
  '0x37527bf7d0d74e51bb6708202ec10a208029fdd9c3c7af8104fcebaea106a8b6';
const verifyChecks = [
  'chain_id',
  'freshness',
  'registered',
  'circuit_impl',
  'proxy_code',
  'factory_impl',
  'beacon_owner',
  'factory_sealed',
  'netlist_decode',
  'metadata_consistency',
  'dimensions',
  'spec_match',
  'differential',
];
const watchChecks = [
  'rpc_health',
  'block_freshness',
  'block_progress',
  'factory_registration',
  'factory_seal',
  'beacon_owner',
  'factoryImplementation',
  'circuitImplementation',
  'processorCodeHash',
  'circuit_info',
  'netlist_hash',
  'reverify_available',
];
const empty = (a) => Array.isArray(a) && a.length === 0;
const same = (a, b) => canonicalJson(a) === canonicalJson(b);
const atTarget = (s) =>
  s.processor === target.processor && s.circuitId === 3151;
function complete(rows, ids, field, expected) {
  return (
    Array.isArray(rows) &&
    rows.length === ids.length &&
    ids.every((id) => rows.some((r) => r.id === id && r[field] === expected))
  );
}

async function validReport(r, spec) {
  const c = r.chain,
    b = c.block,
    v = r.method.coverage,
    d = r.method.differential;
  if (!(
    r.format === REPORT_FORMAT &&
    r.mode === 'live' &&
    r.banner === null &&
    r.scenario === null &&
    r.result.status === STATUS.VERIFIED &&
    atTarget(r.subject) &&
    c.key === 'bsc' &&
    c.expectedChainId === 56 &&
    c.reportedChainId === 56 &&
    Number.isSafeInteger(b.number) &&
    b.number > 0 &&
    b.tag === toQuantity(b.number) &&
    /^0x[0-9a-f]{64}$/.test(b.hash) &&
    !/^0x0+$/.test(b.hash) &&
    b.time === new Date(b.timestamp * 1000).toISOString() &&
    r.circuit.nIn === 8 &&
    r.circuit.nOut === 4 &&
    r.circuit.nState === 0 &&
    r.circuit.gateCount === 55 &&
    r.spec.name === spec.name &&
    same(r.spec.document, spec) &&
    r.spec.sha256 === (await specHash(spec)) &&
    v.method === 'exhaustive-onchain-eval' &&
    v.checked === 256 &&
    v.total === 256 &&
    d.status === 'agree' &&
    d.checked === 256 &&
    d.agreed === 256 &&
    empty(d.disagreements) &&
    r.mismatchCount === 0 &&
    empty(r.counterexamples) &&
    empty(r.errors) &&
    r.netlist.bytes === 385 &&
    r.netlist.sha256 === netHash &&
    r.reportSha256 === (await reportHash(r))
  ))
    return false;
  const bytes = hexToBytes(r.netlist.hex, { maxBytes: 385 });
  if ((await sha256Hex(bytes)) !== netHash) return false;
  const replay = await verifyNetlistLocally({
    netlistBytes: bytes,
    nIn: 8,
    nOut: 4,
    spec,
  });
  return (
    replay.localOutcome === STATUS.VERIFIED && replay.coverage.checked === 256
  );
}

function validWatch(w, r) {
  const o = w.observed;
  return (
    o.beaconOwner === chain.factory &&
    w.mode === 'live' &&
    w.network === 'bsc' &&
    atTarget(w.target) &&
    w.rateLimited === false &&
    w.overall === 'OK' &&
    w.at === o.at &&
    Number.isSafeInteger(o.blockNumber) &&
    o.blockNumber > r.chain.block.number &&
    o.blockTimestamp >= r.chain.block.timestamp &&
    same(o.circuitInfo, r.circuit) &&
    o.netlistSha256 === netHash &&
    [
      'factoryImplementation',
      'circuitImplementation',
      'processorCodeHash',
    ].every((k) => o[k] === chain[k]) &&
    complete(
      w.checks.filter((c) => c.state !== 'NOT_OBSERVABLE'),
      watchChecks,
      'state',
      'OK',
    )
  );
}

async function replayArena(arena) {
  const spec = normalizeSpec(EXAMPLE_SPECS['spend-cap']).spec;
  const rerun = await runArena(
    spec,
    await builtinArenaCandidates(await specHash(spec)),
  );
  return (
    rerun.candidates.length === 2 &&
    rerun.candidates.every((c) => c.passed === true) &&
    same(arena, rerun)
  );
}

export async function evaluateGates(input) {
  const checks = [],
    reasons = [];
  async function check(id, reason, predicate) {
    let passed = false;
    try {
      passed = (await predicate()) === true;
    } catch {
      /* incomplete evidence blocks */
    }
    checks.push({ id, passed });
    if (!passed) reasons.push(reason);
  }
  let snapshot;
  try {
    snapshot = structuredClone(input);
  } catch {
    /* no evidence */
  }
  const { reports, arena, watch, stopped, reviewStatus } = snapshot ?? {};
  const pair = Array.isArray(reports) && reports.length === 2 ? reports : [];
  const [a, b] = pair;
  await check(
    'G0.sources',
    'Two matching BSC endpoint and runtime observations required.',
    () =>
      reviewStatus === 'MATCH' &&
      endpoints.every((url) => pair.some((r) => r.chain.rpc === url)) &&
      a.chain.block.hash === b.chain.block.hash &&
      a.chain.block.number === b.chain.block.number &&
      a.chain.block.timestamp === b.chain.block.timestamp &&
      same(a.circuit, b.circuit) &&
      same(a.implementation, b.implementation),
  );
  await check(
    'G1.popcount',
    'Both reports must reproduce POPCOUNT8 at #3151 on all 256 inputs.',
    async () => {
      const spec = normalizeSpec(EXAMPLE_SPECS.popcount8).spec;
      return (await validReport(a, spec)) && (await validReport(b, spec));
    },
  );
  await check(
    'G1.watch',
    'A later clean watcher observation with matching baseline is required.',
    () => validWatch(watch, a),
  );
  await check(
    'G2.arena',
    'The local four-bit Arena result must reproduce both built-in designs.',
    () => replayArena(arena),
  );
  await check(
    'G3.pins',
    'Factory, beacon, implementation or processor pin missing or different.',
    () =>
      pair.length === 2 &&
      pair.every((r) =>
        [
          'factory',
          'circuitBeacon',
          'factoryImplementation',
          'circuitImplementation',
          'processorCodeHash',
        ].every((k) => r.implementation[k] === chain[k]),
      ),
  );
  await check(
    'G3.beaconOwner',
    'Beacon ownership must match the pinned factory on both nodes.',
    () => pair.length === 2 && pair.every(r => r.implementation.beaconOwner === chain.factory),
  );
  await check(
    'G3.seal',
    'Factory seal is absent or unverified.',
    () =>
      pair.length === 2 &&
      pair.every((r) => r.implementation.factorySealed === true),
  );
  await check(
    'G3.clean',
    'Missing checks or unresolved verifier warnings.',
    () =>
      pair.length === 2 &&
      pair.every(
        (r) =>
          empty(r.warnings) &&
          complete(r.checks, verifyChecks, 'status', 'pass'),
      ),
  );
  await check(
    'G3.time',
    'Evidence is stale, future-dated or missing timestamps.',
    () => {
      const now = Date.now();
      const times = [
        a.chain.block.timestamp,
        b.chain.block.timestamp,
        watch.observed.blockTimestamp,
      ];
      return (
        times.every(
          (s) =>
            Number.isSafeInteger(s) &&
            s * 1000 <= now &&
            now - s * 1000 <= 1000 * chain.staleAfterSeconds,
        ) &&
        [a.createdAt, b.createdAt, watch.at].every(
          (s) => Date.parse(s) <= now && Date.parse(s) >= times[0] * 1000,
        )
      );
    },
  );
  await check(
    'G3.stop',
    'Stop active or stop state unavailable.',
    () => stopped === false && input.stopped === false,
  );
  const failed = checks.filter((c) => !c.passed).map((c) => c.id);
  return {
    outcome: failed.length ? 'BLOCKED' : 'LOCAL_EVIDENCE_ONLY',
    liveActions: 'DISABLED',
    checks,
    reasons,
    proposal: {
      action: failed.length ? 'REVIEW_BLOCKERS' : 'REVIEW_LOCAL_EVIDENCE',
      detail: failed.length
        ? reasons.join(' ')
        : 'Inspect the two block-bound reports and the separate local Arena comparison.',
      failedChecks: failed,
      automaticChanges: false,
    },
  };
}
