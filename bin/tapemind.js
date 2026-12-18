#!/usr/bin/env node
// TapeMind CLI. Read-only: it never signs, sends transactions or asks for keys.
// Exit codes (fail closed): 0 = VERIFIED AGAINST SPEC on a live network; 1 = MISMATCH;
// 2 = anything else (UNKNOWN, UNSUPPORTED, PARTIAL, RPC ERROR, bad input); 3 = MOCK DATA or LOCAL SIMULATION ONLY.
// `candidate` has its own codes: 0 = LOCAL CHECK PASSED (local only, never on-chain); 1 = mismatch;
// 2 = any other failure (unsupported spec, incomplete sweep, hash mismatch, bad input).
// `arena` has its own codes: 0 = local comparison complete (advisory only, never on-chain);
// 1 = at least one candidate gave counterexamples; 2 = any other fail-closed result.
// `arena --check` has its own codes: 0 = the saved report was reproduced exactly from the supplied
// files and records a complete comparison; 2 = re-check failed closed (malformed input, hash error,
// content mismatch, or an older report format); 3 = reproduced exactly, but the saved report records a failed-closed Arena.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createSession } from '../src/core/session.js';
import { verifyCircuit, verifyNetlistLocally, STATUS, DISCLAIMER } from '../src/core/verify.js';
import { buildReport, renderText, reportJson, REPORT_FORMAT } from '../src/core/report.js';
import { normalizeSpec } from '../src/core/spec.js';
import { exampleSpec } from '../src/core/examples.js';
import { MOCK_SCENARIOS, MOCK_PROCESSOR } from '../src/core/mocknode.js';
import { LIVE_EXAMPLES, NETWORKS } from '../src/core/networks.js';
import { runWatchChecks, createWatcher } from '../src/core/watcher.js';
import { readinessChecklist } from '../src/core/readiness.js';
import { hexToBytes } from '../src/core/hex.js';
import { cmdOs } from '../src/os/cli.js';

const HELP = `TapeMind - read-only verifier and watcher for TapeOut circuits

Usage:
  tapemind verify --network <bsc|xlayer|mock> --processor <0x..> --circuit <id> --spec <file|BUILTIN>
                  [--rpc <https url>] [--batch-size <1-8>] [--max-inputs <n<=12>] [--sample <count> --seed <n>]
                  [--out report.json] [--text report.txt] [--quiet]
  tapemind verify --network mock --scenario <name> [--spec <file|BUILTIN>] [...]
  tapemind local  --netlist <hex> --nin <n> --nout <n> --spec <file|BUILTIN>
  tapemind watch  --network <bsc|xlayer|mock> --processor <0x..> --circuit <id>
                  [--baseline report.json] [--interval <sec, min 30>] [--once] [--rpc <url>]
  tapemind readiness --report report.json
  tapemind candidate [--spec <file|spend-cap>] [--out candidate.json] [--text candidate.txt]
                     Compile the 4-bit amount <= cap policy into a NAND-only TAP-02 netlist and check
                     it locally on all 256 inputs. LOCAL ONLY: no network, nothing taped out.
  tapemind candidate --check candidate.json   Re-check a saved candidate artifact from scratch.
  tapemind arena --spec <file|spend-cap> <candidate.json> <candidate.json> [...] [--builtin]
                 [--out arena.json] [--text arena.txt]
                     Local Arena (limited prototype): check every candidate on all 256 inputs against
                     the same spec, then compare passing candidates on two local structural
                     metrics, NAND count and NAND logic depth (gate levels), by Pareto dominance:
                     one candidate dominating all others, a tie, or a trade-off with no overall
                     winner. No weighted score; byte length (7 x NAND) is not compared. Depth is not
                     latency, timing, gas or tape-out cost. Advisory only: nothing is selected,
                     promoted or taped out. LOCAL ONLY — NOT TAPED OUT. No network.
                     --builtin adds the compiler's two constructions (borrow-ripple, mux-chain).
  tapemind arena --check <arena-report.json> --spec <spec file> <candidate.json> [...] [--builtin]
                 [--out recheck.json]
                     Offline re-check of a saved Arena report: rerun the Arena from the supplied spec
                     file and candidate files, verify the report's own hash and require the saved
                     report to equal the new one (canonical JSON; formatting and key order ignored).
                     A consistency check against the supplied files, not authentication or proof of
                     where they came from. Only current-format reports (tapemind-arena-report/2) are
                     accepted; an older report is refused (exit 2) and must be regenerated.
  tapemind os <roles|role|run|qualify|stop|resume|revoke|status|relays|audit-verify> ...
                     Local TapeMind OS sandbox (73 role units, end-to-end workflow, simulation only).
                     See: tapemind os help
  tapemind scenarios | examples | help

${DISCLAIMER}
No keys, no signing, no transactions. eth_call / eth_getStorageAt / eth_getCode / block reads only.`;

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[k] = true; else { out[k] = next; i++; }
    } else out._.push(a);
  }
  return out;
}

function loadSpec(ref) {
  if (!ref) throw new Error('--spec is required (a JSON file or a builtin name such as NAND2)');
  const raw = existsSync(ref) ? readFileSync(ref, 'utf8') : exampleSpec(ref);
  return normalizeSpec(raw);
}

function batchLimits(a) {
  if (!a['batch-size']) return undefined;
  const n = Number(a['batch-size']);
  if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error('--batch-size must be 1 to 8');
  return { batchSize: n };
}

function exitCodeFor(status) {
  if (status === STATUS.VERIFIED) return 0;
  if (status === STATUS.MISMATCH) return 1;
  if (status === STATUS.MOCK || status === STATUS.LOCAL) return 3;
  return 2;
}

async function cmdVerify(a) {
  const network = a.network ?? 'bsc';
  const scenario = a.scenario && a.scenario !== true ? a.scenario : null;
  if (network !== 'mock' && scenario) throw new Error('--scenario is only for --network mock');
  const sc = scenario ? MOCK_SCENARIOS[scenario] : null;
  if (scenario && !sc) throw new Error(`unknown scenario. Try: ${Object.keys(MOCK_SCENARIOS).join(', ')}`);
  const { spec, warnings } = loadSpec(a.spec && a.spec !== true ? a.spec : sc?.spec);
  const ctrl = new AbortController();
  process.on('SIGINT', () => ctrl.abort());
  const s = createSession({ network, rpcUrl: a.rpc, scenario, signal: ctrl.signal, rpcLimits: batchLimits(a) });
  const processor = a.processor ?? (network === 'mock' ? MOCK_PROCESSOR : undefined);
  const circuitId = a.circuit ?? sc?.circuitId;
  if (!processor || !circuitId) throw new Error('--processor and --circuit are required');
  const sample = a.sample ? { count: Number(a.sample), seed: Number(a.seed ?? 1) } : null;
  if (network !== 'mock') process.stderr.write(`Reading ${NETWORKS[network].name} through ${s.rpc.displayUrl} (read-only)...\n`);
  else process.stderr.write('MOCK MODE: in-memory fake node, no blockchain is read.\n');
  const result = await verifyCircuit({
    adapter: s.adapter, network: s.network, processor, circuitId, spec, specWarnings: warnings,
    options: { maxInputs: a['max-inputs'] ? Number(a['max-inputs']) : undefined, sample, signal: ctrl.signal,
      onProgress: (p) => { if (!a.quiet && p.stage === 'sweep') process.stderr.write(`\r${p.message}   `); } },
  });
  if (!a.quiet) process.stderr.write('\n');
  const report = await buildReport(result, { scenario, specRef: a.spec && a.spec !== true ? a.spec : sc?.spec });
  if (a.out) writeFileSync(a.out, reportJson(report));
  if (a.text) writeFileSync(a.text, renderText(report));
  process.stdout.write(renderText(report));
  return exitCodeFor(report.result.status);
}

async function cmdLocal(a) {
  const { spec, warnings } = loadSpec(a.spec);
  const bytes = hexToBytes(String(a.netlist ?? ''), { maxBytes: 2 * 1024 * 1024 });
  const r = await verifyNetlistLocally({ netlistBytes: bytes, nIn: Number(a.nin), nOut: Number(a.nout), spec, specWarnings: warnings });
  const report = await buildReport(r);
  if (a.out) writeFileSync(a.out, reportJson(report));
  process.stdout.write(renderText(report));
  return exitCodeFor(report.result.status);
}

async function cmdWatch(a) {
  const network = a.network ?? 'bsc';
  const baselineReport = a.baseline ? JSON.parse(readFileSync(a.baseline, 'utf8')) : null;
  if (baselineReport && baselineReport.format !== REPORT_FORMAT) throw new Error(`--baseline must be a verification report (${REPORT_FORMAT}); got format '${baselineReport.format}'. A local candidate artifact cannot be a watch baseline.`);
  const baseline = baselineReport ? {
    netlistSha256: baselineReport.netlist?.sha256, circuitInfo: baselineReport.circuit,
    circuitImplementation: baselineReport.implementation?.circuitImplementation, factoryImplementation: baselineReport.implementation?.factoryImplementation, processorCodeHash: baselineReport.implementation?.processorCodeHash,
  } : null;
  const target = { processor: a.processor ?? baselineReport?.subject?.processor ?? (network === 'mock' ? MOCK_PROCESSOR : undefined), circuitId: a.circuit ?? baselineReport?.subject?.circuitId };
  const scenario = network === 'mock' && a.scenario && a.scenario !== true ? a.scenario : null;
  const print = (r) => {
    process.stdout.write(`\n[${r.at}] ${r.mode === 'mock' ? 'MOCK DATA - ' : ''}overall ${r.overall}\n`);
    for (const c of r.checks) process.stdout.write(`  ${c.state.padEnd(14)} ${c.label}: ${c.detail}\n`);
  };
  const runOnce = async (previous) => {
    const s = createSession({ network, rpcUrl: a.rpc, scenario, rpcLimits: batchLimits(a) });
    return runWatchChecks({ adapter: s.adapter, network: s.network, target, baseline, previous });
  };
  if (a.once) { const r = await runOnce(null); print(r); return r.overall === 'OK' ? 0 : 2; }
  const w = createWatcher({ runOnce, intervalSec: a.interval ? Number(a.interval) : undefined, onResult: (r) => { print(r); if (r.nextDelaySec) process.stdout.write(`  next check in ${r.nextDelaySec}s (Ctrl+C to stop)\n`); },
    onState: (s) => { if (s.state === 'stopped' && s.reason) process.stdout.write(`Watcher stopped: ${s.reason}\n`); } });
  process.on('SIGINT', () => { w.stop(); process.exit(0); });
  process.stdout.write(`Watching ${network} ${target.processor} #${target.circuitId} every ${w.intervalSec}s (read-only, one endpoint, backoff on errors).\n`);
  w.start();
  return new Promise(() => {});
}

async function cmdCandidate(a) {
  // Loaded only for this command, so verify/watch never depend on the candidate generator.
  const { buildCandidate, candidateJson, renderCandidateText, recheckArtifact, isCandidateArtifact } = await import('../src/candidate/artifact.js');
  const { CHECK_STATUS, PASS_LABEL } = await import('../src/candidate/check.js');
  if (a.check) {
    if (a.check === true) throw new Error('--check needs a candidate artifact file');
    let obj;
    try { obj = JSON.parse(readFileSync(a.check, 'utf8')); } catch (e) { throw new Error(`cannot read ${a.check}: ${e.message}`); }
    const r = await recheckArtifact(obj);
    process.stdout.write(`Re-check of ${a.check}: ${r.label}\n  coverage ${r.coverage.checked}/${r.coverage.total}\n`);
    if (isCandidateArtifact(obj)) process.stdout.write('  stage: LOCAL CANDIDATE — NOT TAPED OUT (nothing on-chain)\n');
    for (const x of r.reasons ?? []) process.stdout.write(`  - ${x}\n`);
    for (const m of r.mismatches.slice(0, 20)) process.stdout.write(`  counterexample: amount=${m.amount} cap=${m.cap} expected allow=${m.expectedAllow} actual allow=${m.actualAllow} (${m.witness})\n`);
    for (const e of r.errors.slice(0, 20)) process.stdout.write(`  error: ${e}\n`);
    if (r.status === CHECK_STATUS.PASSED && r.label === PASS_LABEL) return 0;
    return r.mismatchCount > 0 ? 1 : 2;
  }
  const ref = a.spec && a.spec !== true ? a.spec : 'spend-cap';
  const raw = existsSync(ref) ? readFileSync(ref, 'utf8') : exampleSpec(ref);
  const art = await buildCandidate(raw);
  if (a.out) writeFileSync(a.out, candidateJson(art));
  if (a.text) writeFileSync(a.text, renderCandidateText(art));
  process.stdout.write(renderCandidateText(art));
  if (art.check.passed === true && art.check.status === CHECK_STATUS.PASSED && art.check.label === PASS_LABEL && art.netlist) return 0;
  return art.check.mismatchCount > 0 ? 1 : 2;
}

/** Arena inputs from the command line: the --builtin constructions (if asked) and the candidate files. */
async function arenaCandidates(a, specText, { builtinArenaCandidates, unreadableCandidate }) {
  // parseArgs reads `--builtin x.json` as a value for --builtin, so a string there is a file too.
  const files = [...(typeof a.builtin === 'string' ? [a.builtin] : []), ...a._.slice(1)];
  const candidates = [];
  if (a.builtin) {
    const { specHash } = await import('../src/core/spec.js');
    let sha = null;
    try { sha = await specHash(normalizeSpec(specText).spec); } catch { /* runArena reports the spec error */ }
    if (sha) candidates.push(...await builtinArenaCandidates(sha));
  }
  for (const f of files) {
    try { candidates.push(JSON.parse(readFileSync(f, 'utf8'))); }
    catch (e) { candidates.push(unreadableCandidate(basename(f).replace(/\.json$/i, ''), e.message)); }
  }
  return candidates;
}

async function cmdArena(a) {
  // Loaded only for this command, so verify/watch never depend on the Arena. The Arena itself
  // imports no network code; this command only reads local files and writes local files.
  const arena = await import('../src/arena/arena.js');
  const { runArena, arenaJson, renderArenaText, ARENA_STATUS } = arena;
  if (a.check !== undefined) return cmdArenaCheck(a, arena);
  if (!a.spec || a.spec === true) throw new Error('--spec is required: the Arena compares candidates only against an explicitly supplied spec');
  const specText = existsSync(a.spec) ? readFileSync(a.spec, 'utf8') : exampleSpec(a.spec);
  const candidates = await arenaCandidates(a, specText, arena);
  const r = await runArena(specText, candidates);
  if (a.out && a.out !== true) writeFileSync(a.out, arenaJson(r));
  if (a.text && a.text !== true) writeFileSync(a.text, renderArenaText(r));
  process.stdout.write(renderArenaText(r));
  if (r.status === ARENA_STATUS.COMPLETE) return 0;
  return r.candidates.some((e) => e.check.mismatchCount > 0) ? 1 : 2;
}

async function cmdArenaCheck(a, arena) {
  // The saved report is untrusted input: it is parsed and compared, never used as a source of truth.
  const { recheckArenaReport, recheckJson, renderRecheckText, RECHECK_STATUS } = await import('../src/arena/recheck.js');
  if (!a.check || a.check === true) throw new Error('--check needs the saved Arena report file: tapemind arena --check <arena-report.json> --spec <spec file> <candidate.json> [...]');
  if (!a.spec || a.spec === true) throw new Error('--spec is required: a saved Arena report is re-checked only against an explicitly supplied spec file');
  if (!existsSync(a.spec)) throw new Error(`spec file not found: ${a.spec}. The re-check needs the spec file itself, not a built-in example name.`);
  if (!existsSync(a.check)) throw new Error(`saved Arena report not found: ${a.check}`);
  const savedText = readFileSync(a.check, 'utf8');
  const specText = readFileSync(a.spec, 'utf8');
  const candidates = await arenaCandidates(a, specText, arena);
  const r = await recheckArenaReport(savedText, specText, candidates);
  if (a.out && a.out !== true) writeFileSync(a.out, recheckJson(r));
  process.stdout.write(renderRecheckText(r));
  if (r.status === RECHECK_STATUS.REPRODUCED) return 0;
  return r.status === RECHECK_STATUS.REPRODUCED_FAILED_CLOSED ? 3 : 2;
}

function cmdReadiness(a) {
  const report = JSON.parse(readFileSync(a.report, 'utf8'));
  const c = readinessChecklist(report, null);
  process.stdout.write(`Release readiness (advisory only)\n${c.summary}\n\n`);
  for (const i of c.items) process.stdout.write(`  [${i.state.toUpperCase()}] ${i.label}\n      ${i.detail}\n`);
  return 0;
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const cmd = a._[0] ?? 'help';
  try {
    if (cmd === 'verify') return await cmdVerify(a);
    if (cmd === 'local') return await cmdLocal(a);
    if (cmd === 'watch') return await cmdWatch(a);
    if (cmd === 'readiness') return cmdReadiness(a);
    if (cmd === 'candidate') return await cmdCandidate(a);
    if (cmd === 'arena') return await cmdArena(a);
    if (cmd === 'os') return await cmdOs(a);
    if (cmd === 'scenarios') { for (const [k, v] of Object.entries(MOCK_SCENARIOS)) console.log(`${k.padEnd(16)} ${v.title}`); return 0; }
    if (cmd === 'examples') { for (const e of LIVE_EXAMPLES) console.log(`${e.network} ${e.processor} #${e.circuitId} spec ${e.spec}\n    ${e.note}`); return 0; }
    console.log(HELP); return cmd === 'help' ? 0 : 2;
  } catch (e) {
    process.stderr.write(`Error: ${e.message}\n`);
    return 2;
  }
}
main().then((code) => { if (code !== undefined) process.exitCode = code; });
