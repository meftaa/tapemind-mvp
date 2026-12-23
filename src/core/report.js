// Reproducible verification report: JSON (canonical, hashed) and plain text.
// Nothing is published anywhere; the report is a local file the user can copy or download.

import { canonicalJson, sha256Hex } from './hex.js';
import { APP, DISCLAIMER, STATUS_LABEL } from './verify.js';

export const REPORT_FORMAT = 'tapemind-report/1';

const MOCK_BANNER = 'MOCK DATA - NOT A BLOCKCHAIN VERIFICATION. Every value below comes from an in-memory fake node and fake addresses.';
const LOCAL_BANNER = 'LOCAL SIMULATION ONLY - no chain was read. This says nothing about any deployed circuit.';

/** A command that works from a checked-out copy of this project (run in the project folder). */
function reproduceCommand(r, specRef) {
  if (r.mode === 'local') return null;
  const parts = ['node bin/tapemind.js verify', `--network ${r.network.key}`];
  if (r.mode === 'mock' && r.scenario) parts.push(`--scenario ${r.scenario}`);
  else parts.push(`--processor ${r.subject.processor}`, `--circuit ${r.subject.circuitId}`);
  parts.push(`--spec ${specRef && /^[A-Za-z0-9_./-]+$/.test(specRef) ? specRef : '<spec.json>'}`);
  if (r.coverage?.method === 'sampled-onchain-eval') parts.push(`--sample ${r.coverage.checked} --seed ${r.coverage.seed}`);
  return parts.join(' ');
}

/** Build the report object from a verifier result. Deterministic apart from createdAt. */
export async function buildReport(result, { createdAt = new Date().toISOString(), scenario = null, specRef = null, extra = {} } = {}) {
  const r = { ...result, scenario: scenario ?? result.scenario ?? null };
  const report = {
    format: REPORT_FORMAT,
    tool: { name: APP.name, version: APP.version },
    createdAt,
    banner: r.mode === 'mock' ? MOCK_BANNER : r.mode === 'local' ? LOCAL_BANNER : null,
    disclaimer: DISCLAIMER,
    result: {
      status: r.status,
      statusLabel: STATUS_LABEL[r.status] ?? r.status,
      ...(r.mockOutcome ? { mockOutcome: r.mockOutcome, mockOutcomeLabel: STATUS_LABEL[r.mockOutcome] } : {}),
      ...(r.localOutcome ? { localOutcome: r.localOutcome } : {}),
      reason: r.reason,
    },
    mode: r.mode,
    scenario: r.scenario,
    chain: r.mode === 'local' ? null : {
      network: r.network?.name, key: r.network?.key, expectedChainId: r.network?.expectedChainId, reportedChainId: r.chainId,
      block: r.block, rpc: r.network?.rpc, rpcSource: r.network?.rpcSource, addressSource: r.network?.addressSource, evidence: r.network?.evidence,
    },
    subject: r.subject ?? null,
    circuit: r.circuit ?? null,
    implementation: r.implementation ?? null,
    netlist: r.netlist ? { ...r.netlist } : null,
    spec: { name: r.spec.name, sha256: r.spec.hash, document: r.spec.normalized },
    method: {
      coverage: r.coverage,
      differential: r.differential ?? null,
      evaluation: r.mode === 'local' ? 'TAP-02 reference semantics, simulated locally' : 'eth_call eval(id, inputs) at the pinned block, read-only; outputs compared bit by bit with the spec; netlist(id) decoded and simulated locally with TAP-02 rules for cross-check',
    },
    checks: r.checks ?? [],
    counterexamples: r.counterexamples ?? [],
    mismatchCount: r.mismatchCount ?? 0,
    warnings: r.warnings ?? [],
    errors: r.errors ?? [],
    rpcStats: r.rpcStats ?? null,
    timing: { startedAt: r.startedAt, finishedAt: r.finishedAt },
    reproduce: reproduceCommand(r, specRef),
    reproduceNote: r.mode === 'local' ? null : `Run in the project folder. The spec file must hash to ${r.spec.hash}.${r.mode === 'live' ? ` A re-run reads the latest block, not block ${r.block?.number ?? 'n/a'}.` : ''}`,
    notPublished: 'This report was not published on-chain or anywhere else by TapeMind.',
    ...extra,
  };
  report.reportSha256 = await reportHash(report);
  return report;
}

/** SHA-256 of the canonical JSON of the report without reportSha256 and createdAt/timing (so identical checks hash identically). */
export async function reportHash(report) {
  const { reportSha256, createdAt, timing, rpcStats, ...rest } = report;
  return sha256Hex(canonicalJson(rest));
}

export function reportJson(report) { return JSON.stringify(report, null, 2) + '\n'; }

export function renderText(rep) {
  const L = [];
  const hr = '-'.repeat(72);
  if (rep.banner) L.push('*** ' + rep.banner + ' ***', '');
  L.push(`${rep.tool.name} ${rep.tool.version} - verification report (${rep.format})`, hr);
  L.push(`RESULT: ${rep.result.statusLabel}${rep.result.mockOutcomeLabel ? ` (mock outcome: ${rep.result.mockOutcomeLabel})` : ''}`);
  L.push(`  ${rep.result.reason}`, '');
  if (rep.chain) {
    L.push('Chain');
    L.push(`  network:        ${rep.chain.network} (expected chain ID ${rep.chain.expectedChainId}, node reported ${rep.chain.reportedChainId ?? 'n/a'})`);
    if (rep.chain.block) L.push(`  pinned block:   ${rep.chain.block.number} at ${rep.chain.block.time} (hash ${rep.chain.block.hash ?? 'n/a'})`);
    L.push(`  RPC:            ${rep.chain.rpc}`);
    L.push(`  addresses from: ${rep.chain.addressSource}`, '');
  }
  if (rep.subject) L.push('Circuit', `  processor:      ${rep.subject.processor}`, `  circuit ID:     ${rep.subject.circuitId}`);
  if (rep.circuit) {
    L.push(`  dimensions:     ${rep.circuit.nIn} in / ${rep.circuit.nOut} out / ${rep.circuit.nState} state bits / ${rep.circuit.gateCount} gates (circuitInfo)`);
    if (rep.circuit.processorName) L.push(`  processor name: ${rep.circuit.processorName} (on-chain name(), unverified label)`);
    if (rep.circuit.owner) L.push(`  circuit owner:  ${rep.circuit.owner}`);
  }
  if (rep.netlist) {
    L.push(`  netlist:        ${rep.netlist.bytes} bytes, sha256 ${rep.netlist.sha256}`);
    if (rep.netlist.decoded) L.push(`  decoded:        ${rep.netlist.decoded.nand} NAND, ${rep.netlist.decoded.latch} LATCH, ${rep.netlist.decoded.ref} REF (${rep.netlist.decoded.tap02})`);
    if (rep.netlist.refs?.length) for (const x of rep.netlist.refs) L.push(`  REF:            ${x.cpu} #${x.id} ${x.registered ? `sha256 ${x.netlistSha256}` : '(NOT registered)'}`);
  }
  if (rep.implementation) {
    const i = rep.implementation;
    L.push('', 'Implementation state at the pinned block');
    L.push(`  circuit impl:   ${i.circuitImplementation} ${i.circuitImplementation === i.circuitImplementationListed ? '(matches pinned list)' : `(DIFFERS from pinned ${i.circuitImplementationListed})`}`);
    L.push(`  proxy codehash: ${i.processorCodeHash} ${i.processorCodeHash === i.processorCodeHashListed ? '(matches)' : '(DIFFERS)'}`);
    L.push(`  factory impl:   ${i.factoryImplementation} ${i.factoryImplementation === i.factoryImplementationListed ? '(matches)' : '(DIFFERS)'}`);
    if(i.beaconOwner) L.push(`  beacon owner: ${i.beaconOwner}`);
    L.push(`  factory sealed: ${i.factorySealed ? 'yes' : 'NO - review upgrade authority'}`);
  }
  L.push('', 'Spec', `  name:           ${rep.spec.name}`, `  sha256:         ${rep.spec.sha256}`);
  L.push(`  inputs:         ${rep.spec.document.inputs.join(', ')}`, `  outputs:        ${rep.spec.document.outputs.join(', ')}`);
  for (const a of rep.spec.document.assumptions ?? []) L.push(`  assumption:     ${a}`);
  L.push('', 'Method and coverage', `  ${rep.method.coverage.description}`);
  if (rep.method.differential) L.push(`  local TAP-02 cross-check: ${rep.method.differential.status}${rep.method.differential.checked ? ` (${rep.method.differential.agreed ?? 0}/${rep.method.differential.checked} agree)` : ''}`);
  L.push('', 'Checks');
  for (const c of rep.checks) L.push(`  [${c.status.toUpperCase().padEnd(7)}] ${c.label}: ${c.detail}`);
  if (rep.counterexamples.length) {
    L.push('', `Counterexamples (${rep.counterexamples.length} shown of ${rep.mismatchCount})`);
    for (const c of rep.counterexamples) L.push(`  input ${c.input} [${c.inputBits}]  expected ${c.expectedBits}  got ${c.actualBits}`);
  }
  if (rep.warnings.length) { L.push('', 'Warnings'); for (const w of rep.warnings) L.push(`  - ${w}`); }
  if (rep.errors.length) { L.push('', 'Errors'); for (const e of rep.errors) L.push(`  - ${e.stage}: [${e.kind}] ${e.message}`); }
  if (rep.rpcStats) L.push('', `RPC usage: ${rep.rpcStats.requests} HTTP requests, ${rep.rpcStats.calls} calls, ${rep.rpcStats.retries} retries, rate limited: ${rep.rpcStats.rateLimited ? 'yes' : 'no'}`);
  if (rep.reproduce) L.push('', 'Reproduce (from the project folder)', `  ${rep.reproduce}`, `  ${rep.reproduceNote}`);
  L.push('', hr, `Created ${rep.createdAt}. Report sha256 ${rep.reportSha256}.`, rep.notPublished, '', rep.disclaimer, '');
  return L.join('\n');
}
