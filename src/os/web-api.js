// Read-only / ephemeral local sandbox API handlers for the TapeMind OS web interface.
// Every request runs in a fresh, in-memory sandbox with stateDir: null and evidenceFile: null.
// No disk writes, no network calls, no live chain writes, no wallet, no signing, no tape-out.
import { createHash } from 'node:crypto';
import { ROLES, manifestOf } from './catalog.js';
import { bootDemoSandbox } from './boot.js';
import { findRole } from './registry.js';
import { runWorkflow, DEFAULT_CLOCK, NOTHING_LIVE } from './workflow/pipeline.js';
import { runAllGatesDemo } from './workflow/gate-demo.js';
import { runGate3Demo } from './workflow/gate3-demo.js';
import { runGate4Demo } from './workflow/gate4-demo.js';
import { runGate5Demo } from './workflow/gate5-demo.js';
import { qualifyInSimulation } from './workflow/qualification.js';
import { assessRelays } from './products/relaywatch.js';
import { createTapeTrust } from './products/tapetrust.js';
import { detectAndPropose } from './products/selfheal.js';
import { fixture } from './fixtures/data.js';
import { exampleCandidate, SPEND_CAP_POLICY } from './roles/_shared.js';
import { checkDomain, packValues, evaluatePolicy } from './circuit/policy.js';
import { load as loadCircuit, evalComb } from '../core/tap02.js';
import { compileConstruction } from '../candidate/compiler.js';
import { EXAMPLE_SPECS } from '../core/examples.js';
import { normalizeSpec, specHash } from '../core/spec.js';
import { runArena, builtinArenaCandidates } from '../arena/arena.js';

function closureOf(key) {
  const seen = new Set();
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const r = ROLES.find((x) => x.key === k);
    if (!r) return;
    for (const t of manifestOf(r).invokes ?? []) walk(t);
  };
  walk(key);
  return [...seen];
}

function buildOverview() {
  const manifests = ROLES.map(manifestOf);
  const byMode = { deterministic: 0, 'llm-assisted': 0, 'human-controlled': 0 };
  const byGate = {
    'Gate 1': 0,
    'Gate 2': 0,
    'Gate 3': 0,
    'Gate 4': 0,
    'Gate 5': 0,
    'Later (unnumbered)': 0,
  };
  const byPriority = { P0: 0, P1: 0, P2: 0, P3: 0 };
  for (const m of manifests) {
    byMode[m.mode] = (byMode[m.mode] ?? 0) + 1;
    byGate[String(m.gate.home)] = (byGate[String(m.gate.home)] ?? 0) + 1;
    byPriority[m.priority] = (byPriority[m.priority] ?? 0) + 1;
  }
  return {
    environment: 'sandbox',
    liveActions: 'DISABLED',
    statement: NOTHING_LIVE,
    counts: {
      roles: manifests.length,
      byMode,
      byGate,
      byPriority,
      baselineTests: 997,
      testsPassing: 1185,
      testsTotal: 1185,
    },
    verificationRuns: [
      { platform: 'Local checks · Debian 13.7 x86_64 (Node 24.22.3)', suite: 'npm test', result: '1185 / 1185 passed', checks: 'Arena, 73 manifests and role matrix checked. Production transfers disabled.' },
      { platform: 'Windows PowerShell', suite: 'npm.cmd test', result: 'Pending owner run', checks: 'Earlier package results do not cover this build.' },
    ],
    gates: [
      { gate: 'Gate 0-1', name: 'Read-only Verifier & Watcher', status: 'LIVE_READ_ONLY', detail: 'Check a BSC processor and circuit against a specification. Watch a verified baseline in a visible tab. Two-node review is available for #3151.' },
      { gate: 'Gate 2', name: 'Local Arena (4-bit amount <= cap)', status: 'COMPLETE_SCOPED', detail: 'Complete only for the owner-accepted 4-bit amount <= cap scope (256/256 exhaustive check, Pareto comparison on NAND count and logic depth).' },
      { gate: 'Gate 3', name: 'Local Guardian & Human Console', status: 'PUBLIC_REVIEW', detail: 'Anyone can inspect checks and record a local review. Guardian protects local reference export. Owner acceptance and external enforcement remain pending.' },
      { gate: 'Gate 4', name: 'Shadow & Simulated Execution', status: 'SHADOW_READ_ONLY', detail: 'Compare a BSC read at a verified block with local replay and the specification. SIM balances remain isolated. No external execution.' },
      { gate: 'Gate 5', name: 'Learning & Improvement Proposals', status: 'PROPOSAL_ONLY', detail: 'RSI checks local NAND improvements against the original circuit and specification. No automatic promotion.' },
      { gate: 'Later', name: 'DAO, Economy & Ecosystem', status: 'LOCAL_SAFE_ONLY', detail: 'Advisory votes, human veto, SIM credits from evidence, reputation proposals only.' },
    ],
    notBuilt: [
      { item: 'Live blockchain writes & transactions', status: 'DISABLED_BY_DESIGN', note: 'No signing, no transaction broadcast, no endpoint rotation.' },
      { item: 'Live wallet & custody', status: 'DISABLED_BY_DESIGN', note: 'No key management, no browser wallet hooks, no real funds.' },
      { item: 'Live payments & tape-out', status: 'DISABLED_BY_DESIGN', note: 'Best workflow outcome is ELIGIBLE_LIVE_ACTION_DISABLED.' },
      { item: 'External language model', status: 'NOT_BUILT', note: '27 LLM-assisted roles use a deterministic local template proposer (EN/BN/ZH).' },
    ],
    openItems: [
      { id: 'factory-mismatch', severity: 'UNRESOLVED', title: 'Factory implementation mismatch', detail: 'Two recorded upgrades explain the difference from TAP-10. Both nodes agreed at BSC block 140982754. Source and pin review remain open.' },
      { id: 'live-warnings', severity: 'UNRESOLVED', title: 'Circuit #3151 · Upgrade risk', detail: 'The implementation differs from the pin and the factory is unsealed. The beacon reported a zero owner. Check the current state before relying on a result.' },
      { id: 'date-discrepancy', severity: 'UNRESOLVED', title: 'Historical time evidence', detail: '8 Dec dates the research snapshot. Two BSC nodes confirmed block 139689068 at 13:26:30 UTC on 16 Dec 2026. The old session and build clocks remain unverified.' },
    ],
  };
}

async function handleRoleRun(params) {
  const ref = params.get('key') || params.get('id') || '';
  const role = findRole(ref);
  if (!role) return { status: 404, body: { ok: false, error: `Unknown role '${ref}'` } };
  const m = manifestOf(role);
  const sb = await bootDemoSandbox({ only: closureOf(role.key), clockStart: DEFAULT_CLOCK });
  const entry = sb.registry.get(role.key);
  const input = await entry.module.example();
  const humanName = (params.get('human') || '').trim();
  const result = {
    role: role.key,
    unitId: m.unitId,
    name: m.name,
    mode: m.mode,
    environment: 'sandbox',
    liveActions: 'DISABLED',
    operatorMode: sb.human.mode,
    exampleInput: input,
  };
  try {
    result.output = await sb.runtime.invoke(role.key, input, humanName ? { human: { by: humanName } } : {});
    result.ok = true;
  } catch (e) {
    result.ok = false;
    result.error = { code: e.code ?? 'ERROR', message: String(e.message) };
  }
  const chain = sb.evidence.verify();
  result.evidence = { entries: sb.evidence.length, head: sb.evidence.head(), chainOk: chain.ok, events: sb.evidence.entries().map((e) => e.event) };
  result.counters = sb.runtime.status().counters;
  return { status: 200, body: result };
}

async function handleWorkflow(params) {
  const goal = (params.get('goal') || 'Allow a payment only when the amount is at most the cap').trim();
  const operator = (params.get('operator') || '').trim() || null;
  const approveList = (params.get('approve') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const maxVariants = parseBoundedInt(params.get('maxVariants'), 12, 1, 50);
  const watchProcessor = (params.get('watchProcessor') || 'sim:processor-1').trim();
  const injectFault = params.get('injectFault') === '1' || params.get('injectFault') === 'true';

  const sb = await bootDemoSandbox({ clockStart: DEFAULT_CLOCK });
  const res = await runWorkflow({
    sandbox: sb,
    goal,
    operator,
    decisions: {
      policy: approveList.includes('policy'),
      release: approveList.includes('release'),
      promotion: approveList.includes('promotion'),
    },
    limits: { maxVariants },
    watchProcessor: watchProcessor === 'sim:processor-2' ? 'sim:processor-2' : 'sim:processor-1',
    injectFault,
  });
  return { status: 200, body: res };
}

function parseBoundedInt(raw, fallback, min, max) {
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.trunc(n), max));
}

async function handleQualify(params) {
  const decisions = parseBoundedInt(params.get('decisions'), 200, 1, 1000);
  const seed = parseBoundedInt(params.get('seed'), 1, 1, 99999);
  const perTxCap = parseBoundedInt(params.get('perTxCap'), 12, 1, 15);
  const dailyCap = parseBoundedInt(params.get('dailyCap'), 400, 1, 10000);
  if (perTxCap > dailyCap) {
    return { status: 400, body: { ok: false, error: `Invalid budget: perTxCap (${perTxCap}) cannot exceed dailyCap (${dailyCap})` } };
  }
  const netlistHex = exampleCandidate(SPEND_CAP_POLICY).netlistHex;
  const res = await qualifyInSimulation({
    policy: SPEND_CAP_POLICY,
    netlistHex,
    decisions,
    seed,
    budget: { perTxCap, dailyCap },
  });
  return { status: 200, body: res };
}

async function handleProducts() {
  const relayReport = assessRelays(fixture('relays'));
  const sb = await bootDemoSandbox({ clockStart: DEFAULT_CLOCK });
  const wf = await runWorkflow({
    sandbox: sb,
    goal: 'Allow a payment only when the amount is at most the cap',
    operator: 'Sandbox Preview',
    decisions: { policy: true, release: true, promotion: false },
    limits: { maxVariants: 8 },
  });
  const trust = createTapeTrust({ human: sb.human });
  const trustSummary = trust.summarize({
    subject: { specHash: wf.verification?.specHash, netlistSha256: wf.verification?.netlistSha256 },
    verification: wf.verification,
    watch: wf.watch,
    guardian: wf.guardian,
    audit: wf.evidence,
    relays: relayReport,
  });
  const selfHeal = detectAndPropose({
    relayReport,
    evidenceEntries: sb.evidence.entries(),
    watch: wf.watch,
  });
  return {
    status: 200,
    body: {
      environment: 'sandbox',
      liveActions: 'DISABLED',
      relayWatch: relayReport,
      tapeTrust: trustSummary,
      selfHeal,
    },
  };
}

async function handleArena() {
  const specObj = EXAMPLE_SPECS['spend-cap'];
  const { spec } = normalizeSpec(specObj);
  const sHash = await specHash(spec);
  const candidates = await builtinArenaCandidates(sHash);
  const report = await runArena(specObj, candidates);
  return { status: 200, body: report };
}

async function handleGateDemo(params) {
  const goal = (params.get('goal') || 'Allow a payment only when the amount is at most the cap').trim();
  const operator = (params.get('operator') || 'Local Operator').trim() || 'Local Operator';
  const payAmount = parseBoundedInt(params.get('payAmount'), 5, 1, 20);
  const maxVariants = parseBoundedInt(params.get('maxVariants'), 8, 1, 30);
  const triggerStop = params.get('triggerStop') === '1' || params.get('triggerStop') === 'true';
  const daoVeto = params.get('daoVeto') === '1' || params.get('daoVeto') === 'true';
  const injectFault = params.get('injectFault') === '1' || params.get('injectFault') === 'true';
  const watchProcessor = (params.get('watchProcessor') || 'sim:processor-1').trim();
  const res = await runAllGatesDemo({
    goal,
    operator,
    payAmount,
    maxVariants,
    triggerStop,
    daoVeto,
    injectFault,
    watchProcessor,
  });
  return { status: 200, body: res };
}

async function handleEvalSpendCap(params) {
  const rawAmount = params.get('amount');
  const rawCap = params.get('cap');
  const parseStrictNum = (v) => {
    if (v === null || v === undefined) return undefined;
    const s = String(v).trim();
    if (s === '') return undefined;
    if (!/^-?\d+$/.test(s)) return s;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : s;
  };
  const amount = parseStrictNum(rawAmount);
  const cap = parseStrictNum(rawCap);
  const dom = checkDomain(SPEND_CAP_POLICY, { amount, cap });
  const built = compileConstruction('borrow-ripple');
  const netlistSha256 = '0x' + createHash('sha256').update(built.bytes).digest('hex');
  const gateCount = Math.floor(built.bytes.length / 7);
  if (!dom.ok) {
    return {
      status: 200,
      body: {
        ok: true,
        environment: 'sandbox',
        liveActions: 'DISABLED',
        domainGuard: 'REJECTED_FAIL_CLOSED',
        amount: rawAmount,
        cap: rawCap,
        allow: 0,
        problems: dom.problems,
        netlistSha256,
        gateCount,
      },
    };
  }
  const packed = packValues(SPEND_CAP_POLICY, { amount, cap });
  const circuit = loadCircuit(built.bytes, 8, 1);
  const nandAllow = Number(evalComb(circuit, packed));
  const referenceAllow = evaluatePolicy(SPEND_CAP_POLICY, { amount, cap });
  return {
    status: 200,
    body: {
      ok: true,
      environment: 'sandbox',
      liveActions: 'DISABLED',
      domainGuard: 'PASSED',
      amount,
      cap,
      packedInput: packed,
      packedBinary: packed.toString(2).padStart(8, '0'),
      nandAllow,
      referenceAllow,
      agree: nandAllow === referenceAllow,
      netlistSha256,
      gateCount,
    },
  };
}

async function handleGate3Demo(params) {
  const operator = params.has('operator') ? String(params.get('operator')).trim() : 'Local Operator';
  const action = (params.get('action') || 'release').trim();
  const approvalMode = (params.get('approvalMode') || 'valid').trim();
  const watchProcessor = (params.get('watchProcessor') || 'sim:processor-1').trim();
  const applyVeto = params.get('applyVeto') === '1' || params.get('applyVeto') === 'true';
  const triggerStop = params.get('triggerStop') === '1' || params.get('triggerStop') === 'true';
  const resumeAfterStop = params.get('resumeAfterStop') === '1' || params.get('resumeAfterStop') === 'true';
  const res = await runGate3Demo({
    operator,
    action,
    approvalMode,
    watchProcessor,
    applyVeto,
    triggerStop,
    resumeAfterStop,
  });
  return { status: 200, body: res };
}

async function handleGate4Demo(params) {
  const amount = parseBoundedInt(params.get('amount'), 6, 1, 50);
  const perTxCap = parseBoundedInt(params.get('perTxCap'), 10, 1, 30);
  const dailyCap = parseBoundedInt(params.get('dailyCap'), 25, 1, 100);
  if (perTxCap > dailyCap) {
    return { status: 400, body: { ok: false, error: `Invalid budget: perTxCap (${perTxCap}) cannot exceed dailyCap (${dailyCap})` } };
  }
  const txCount = parseBoundedInt(params.get('txCount'), 2, 1, 5);
  const recipient = (params.get('recipient') || 'sim:vendor').trim();
  const operator = params.has('operator') ? String(params.get('operator')).trim() : 'Local Operator';
  const triggerStop = params.get('triggerStop') === '1' || params.get('triggerStop') === 'true';
  const res = await runGate4Demo({ amount, perTxCap, dailyCap, txCount, recipient, operator, triggerStop });
  return { status: 200, body: res };
}

async function handleGate5Demo(params) {
  const currentNandCount = parseBoundedInt(params.get('currentNandCount'), 40, 20, 60);
  const rsiTarget = (params.get('rsiTarget') || 'generator').trim();
  const dreamCount = parseBoundedInt(params.get('dreamCount'), 20, 5, 100);
  const rawConsent = params.get('mirrorConsent');
  const mirrorConsent = rawConsent === null ? true : !(rawConsent === '0' || rawConsent === 'false');
  const res = await runGate5Demo({ currentNandCount, rsiTarget, dreamCount, mirrorConsent });
  return { status: 200, body: res };
}

export async function handleOsApi(urlString) {
  const u = new URL(urlString, 'http://127.0.0.1');
  const p = u.pathname;
  try {
    if (p === '/api/os/overview') return { status: 200, body: buildOverview() };
    if (p === '/api/os/roles') return { status: 200, body: { count: ROLES.length, roles: ROLES.map(manifestOf) } };
    if (p === '/api/os/role') return await handleRoleRun(u.searchParams);
    if (p === '/api/os/workflow') return await handleWorkflow(u.searchParams);
    if (p === '/api/os/qualify') return await handleQualify(u.searchParams);
    if (p === '/api/os/products') return await handleProducts();
    if (p === '/api/os/arena') return await handleArena();
    if (p === '/api/os/gate-demo') return await handleGateDemo(u.searchParams);
    if (p === '/api/os/gate3-demo') return await handleGate3Demo(u.searchParams);
    if (p === '/api/os/gate4-demo') return await handleGate4Demo(u.searchParams);
    if (p === '/api/os/gate5-demo') return await handleGate5Demo(u.searchParams);
    if (p === '/api/os/eval-spend-cap') return await handleEvalSpendCap(u.searchParams);
    return null;
  } catch (e) {
    if (e?.code === 'INVALID_INPUT' || e?.code === 'PERMISSION_DENIED') {
      return { status: 400, body: { ok: false, code: e.code, error: String(e.message) } };
    }
    throw e;
  }
}
