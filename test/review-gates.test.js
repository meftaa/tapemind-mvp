import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateGates } from '../src/core/review-gates.js';
import { NETWORKS } from '../src/core/networks.js';
import { reportHash } from '../src/core/report.js';
import { normalizeSpec, specHash } from '../src/core/spec.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';
import { runArena, builtinArenaCandidates } from '../src/arena/arena.js';

// These altered reports exercise policy branches only. They are not chain evidence.
async function synthetic() {
  const r = JSON.parse(
    readFileSync(
      new URL('../examples/live/live-bsc-3151.json', import.meta.url),
    ),
  );
  const timestamp = Math.floor(Date.now() / 1000) - 5;
  Object.assign(r.chain.block, {
    timestamp,
    time: new Date(timestamp * 1000).toISOString(),
  });
  r.createdAt = new Date().toISOString();
  r.implementation.factoryImplementation = NETWORKS.bsc.factoryImplementation;
  r.implementation.factorySealed = true;
  r.implementation.beaconOwner = NETWORKS.bsc.factory;
  r.checks.push({id:'beacon_owner'});
  r.warnings = [];
  r.checks.forEach((c) => {
    c.status = 'pass';
    c.detail = 'synthetic fixture';
  });
  const reports = [r, structuredClone(r)];
  reports[0].chain.rpc = NETWORKS.bsc.defaultRpc;
  reports[1].chain.rpc = 'https://bsc-rpc.publicnode.com';
  for (const entry of reports) entry.reportSha256 = await reportHash(entry);
  const ids = [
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
  const watch = {
    at: r.createdAt,
    mode: 'live',
    network: 'bsc',
    target: r.subject,
    rateLimited: false,
    overall: 'OK',
    checks: ids.map((id) => ({ id, state: 'OK' })),
    observed: {
      at: r.createdAt,
      blockNumber: r.chain.block.number + 1,
      blockTimestamp: timestamp + 1,
      circuitInfo: r.circuit,
      netlistSha256: r.netlist.sha256,
      ...r.implementation,
    },
  };
  const spec = normalizeSpec(EXAMPLE_SPECS['spend-cap']).spec;
  const arena = await runArena(
    spec,
    await builtinArenaCandidates(await specHash(spec)),
  );
  return { reports, arena, watch, reviewStatus: 'MATCH', stopped: false };
}

test('review gates permit at most a local artifact under synthetic clean conditions', async () => {
  const result = await evaluateGates(await synthetic());
  assert.deepEqual(result.reasons, []);
  assert.equal(result.outcome, 'LOCAL_EVIDENCE_ONLY');
  assert.equal(result.liveActions, 'DISABLED');
  assert.equal(result.proposal.automaticChanges, false);
});

test('review gates block missing, inconsistent, stale and stopped evidence even after recomputing hashes', async () => {
  const original = await synthetic();
  for (const [name, edit] of Object.entries({
    duplicate: (d) => (d.reports[1] = d.reports[0]),
    fork: (d) => (d.reports[0].chain.block.hash = '0x' + 'a'.repeat(64)),
    sampled: (d) => (d.reports[1].method.coverage.checked = 255),
    mock: (d) => (d.reports[0].mode = 'mock'),
    stale: (d) => (d.watch.observed.blockTimestamp -= 600),
    changed: (d) => (d.watch.observed.circuitImplementation = 'wrong'),
    stopped: (d) => (d.stopped = true),
    noStop: (d) => delete d.stopped,
    disagreement: (d) => (d.reviewStatus = 'DISAGREEMENT'),
    noWatch: (d) => delete d.watch,
    missingCheck: (d) => d.watch.checks.pop(),
    missingPin: (d) =>
      d.reports.forEach((r) => delete r.implementation.factoryImplementation),
    missingOwner: d => delete d.reports[0].implementation.beaconOwner,
    zeroOwner: d => d.watch.observed.beaconOwner = '0x'+'0'.repeat(40),
    unsealed: (d) =>
      d.reports.forEach((r) => (r.implementation.factorySealed = false)),
    warning: (d) => d.reports[0].warnings.push('Unresolved'),
    tampered: (d) => (d.reports[1].netlist.hex = '0x01'),
    arena: (d) => (d.arena.candidates[0].metrics.nandCount = 0),
    wrongChain: (d) => (d.reports[0].chain.reportedChainId = 97),
  })) {
    const d = structuredClone(original);
    edit(d);
    for (const report of d.reports)
      report.reportSha256 = await reportHash(report);
    const result = await evaluateGates(d);
    assert.equal(result.outcome, 'BLOCKED', name);
    assert.ok(result.reasons.length, name);
    assert.equal(result.liveActions, 'DISABLED');
    assert.equal(result.proposal.automaticChanges, false);
  }
});
test('review gates reject corrupt self-hashes, malformed input and emergency stop during async checks', async () => {
  for (const arg of [null, {}, undefined, { reports: [null, null] }])
    assert.equal((await evaluateGates(arg)).outcome, 'BLOCKED');
  const d = await synthetic();
  const run = evaluateGates(d);
  d.stopped = true;
  assert.ok((await run).proposal.failedChecks.includes('G3.stop'));
  d.stopped = false;
  d.reports[0].reportSha256 = 'bad';
  assert.ok(
    (await evaluateGates(d)).proposal.failedChecks.includes('G1.popcount'),
  );
});
