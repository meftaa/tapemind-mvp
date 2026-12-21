// Full-lifecycle All-Gates Sandbox Demo (Gate 0-1, Gate 2, Gate 3, Gate 4, Gate 5, Later).
// Runs real deterministic role units, hash-chained evidence, fail-closed Guardian, Emergency Stop,
// simulated Executor (shadow/canary/live-disabled), Evolver/RSI proposals, and DAO/Economy/Reputation
// in a single ephemeral local sandbox. Every live action stays DISABLED.
import { bootDemoSandbox } from '../boot.js';
import { runWorkflow, DEFAULT_CLOCK, NOTHING_LIVE } from './pipeline.js';
import { createDao } from '../ecosystem/dao.js';
import { createEconomy } from '../ecosystem/economy.js';
import { scoreRoles, proposeRestrictions } from '../ecosystem/reputation.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../roles/_shared.js';
import { hashOf } from '../kernel/canon.js';
import { EXAMPLE_SPECS } from '../../core/examples.js';
import { normalizeSpec, specHash } from '../../core/spec.js';
import { runArena, builtinArenaCandidates } from '../../arena/arena.js';

export const GATE_DEMO_FORMAT = 'tapemind-all-gates-demo/1';

function clampInt(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.trunc(n), max));
}

/**
 * Run a deterministic end-to-end demonstration across all gates (Gate 0-1 through Later).
 * @param {object} [o]
 * @param {string} [o.goal]            Goal in EN, BN, or ZH.
 * @param {string} [o.operator]        Named human operator (defaults to 'Local Operator').
 * @param {number} [o.payAmount]       Simulated SIM payment amount for Gate 4 (1..20; cap is 10).
 * @param {boolean} [o.triggerStop]    Engage Role 08 Emergency Stop before Gate 4 to prove independent halt.
 * @param {boolean} [o.daoVeto]        Apply a human DAO veto in Later phase to prove human override.
 * @param {boolean} [o.injectFault]    Corrupt a candidate in Gate 1/2 to exercise Circuit Doctor.
 * @param {string} [o.watchProcessor]  Fixture processor ('sim:processor-1' or 'sim:processor-2').
 * @param {number} [o.maxVariants]     Max compiler variants (1..30, default 8).
 */
export async function runAllGatesDemo(o = {}) {
  const goal = String(o.goal || 'Allow a payment only when the amount is at most the cap').trim();
  const operator = String(o.operator || 'Local Operator').trim() || 'Local Operator';
  const payAmount = clampInt(o.payAmount ?? 5, 5, 1, 20);
  const maxVariants = clampInt(o.maxVariants ?? 8, 8, 1, 30);
  const triggerStop = Boolean(o.triggerStop);
  const daoVeto = Boolean(o.daoVeto);
  const injectFault = Boolean(o.injectFault);
  const watchProcessor = o.watchProcessor === 'sim:processor-2' ? 'sim:processor-2' : 'sim:processor-1';

  const sb = await bootDemoSandbox({ clockStart: DEFAULT_CLOCK });

  // Gate 0-1 + Gate 2 (OS Arena) + Gate 3 (Guardian) + Gate 5 (Evolver) via real workflow
  const wf = await runWorkflow({
    sandbox: sb,
    goal,
    operator,
    decisions: { policy: true, release: true, promotion: true },
    limits: { maxVariants },
    watchProcessor,
    injectFault,
  });

  // Gate 2: Accepted 4-bit spend-cap Arena report (256/256 exhaustive Pareto)
  const specObj = EXAMPLE_SPECS['spend-cap'];
  const { spec } = normalizeSpec(specObj);
  const sHash = await specHash(spec);
  const arenaCandidates = await builtinArenaCandidates(sHash);
  const acceptedArena = await runArena(specObj, arenaCandidates);

  // Gate 3: Prove Guardian fails closed without human approval, and optionally engage Emergency Stop
  const subject = {
    specHash: wf.verification?.specHash ?? sHash,
    netlistSha256: wf.verification?.netlistSha256 ?? exampleCandidate(SPEND_CAP_POLICY).netlistSha256,
  };
  const expiresAt = new Date(sb.clock.peekMs() + 24 * 3600_000).toISOString();
  const unapprovedGuardian = await sb.runtime.invoke('guardian', {
    subject,
    verification: wf.verification ? { ...wf.verification, verified: wf.verification.outcome === 'VERIFIED_AGAINST_SPEC' } : { verified: false, outcome: 'UNVERIFIED' },
    watch: wf.watch ?? { overall: 'UNKNOWN', checks: [] },
    scope: { action: 'release', expiresAt, permissions: [] },
    approval: null,
  });

  let emergencyStopResult = null;
  if (triggerStop) {
    emergencyStopResult = await sb.runtime.invoke(
      'emergency-stop',
      { action: 'stop', reason: 'All-gates demo emergency stop verification' },
      { human: { by: operator } },
    );
  }

  // Gate 4: Shadow comparison + Restricted Executor (shadow, canary, live-disabled)
  // Must respect both Role 08 Emergency Stop and Gate 3 Guardian approval.
  const budget = { perTxCap: 10, dailyCap: 30 };
  const payment = { from: 'sim:treasury', to: 'sim:vendor', amount: payAmount };
  const allowList = ['sim:vendor'];
  const upstreamApproved = wf.status === 'ELIGIBLE_LIVE_ACTION_DISABLED'
    && wf.guardian?.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED'
    && Boolean(wf.policy);
  let gate4;

  if (triggerStop) {
    let blockedCode = 'UNKNOWN';
    let blockedMessage = '';
    try {
      await sb.runtime.invoke('executor', { mode: 'shadow', payment, budget, allowList, expiresAt });
    } catch (e) {
      blockedCode = e.code ?? 'ERROR';
      blockedMessage = String(e.message ?? e);
    }
    gate4 = {
      gate: 'Gate 4',
      name: 'Restricted Executor & Shadow',
      status: 'BLOCKED_BY_EMERGENCY_STOP',
      demoStatus: 'SANDBOX_DEMO_HALTED',
      liveActions: 'DISABLED',
      emergencyStopEnforced: blockedCode === 'EMERGENCY_STOP_ACTIVE',
      error: { code: blockedCode, message: blockedMessage },
      simLedgerBalances: sb.runtime.ledger.snapshot(),
    };
  } else if (!upstreamApproved) {
    const blockedByGuardian = wf.guardian?.decision === 'BLOCKED';
    gate4 = {
      gate: 'Gate 4',
      name: 'Restricted Executor & Shadow',
      status: blockedByGuardian ? 'BLOCKED_BY_GUARDIAN' : 'BLOCKED_UPSTREAM_UNVERIFIED',
      demoStatus: 'SANDBOX_DEMO_STOPPED',
      liveActions: 'DISABLED',
      reason: blockedByGuardian
        ? `Guardian blocked release (${(wf.guardian.failed ?? []).join(', ') || 'policy/watch'})`
        : `Upstream workflow stopped at ${wf.status}`,
      simLedgerBalances: sb.runtime.ledger.snapshot(),
    };
  } else {
    const shadowPolicy = wf.policy;
    const shadowNetlist = exampleCandidate(shadowPolicy).netlistHex;
    const shadowOut = await sb.runtime.invoke('shadow', {
      policy: shadowPolicy,
      netlistHex: shadowNetlist,
    });
    const execShadow = await sb.runtime.invoke('executor', {
      mode: 'shadow',
      payment,
      budget,
      allowList,
      expiresAt,
    });
    const canaryApproval = sb.human.approve({
      by: operator,
      scope: 'canary',
      subject: { payment, budget },
      note: 'All-gates demo canary payment approval (SIM only)',
    });
    const execCanary = await sb.runtime.invoke('executor', {
      mode: 'canary',
      payment,
      budget,
      allowList,
      expiresAt,
      approval: canaryApproval,
    });
    const execLive = await sb.runtime.invoke('executor', {
      mode: 'live',
      payment,
      budget,
      allowList,
      expiresAt,
    });
    gate4 = {
      gate: 'Gate 4',
      name: 'Restricted Executor & Shadow',
      status: execCanary.result?.performed ? 'SIMULATED_CANARY_RECORDED' : 'REJECTED_FAIL_CLOSED',
      demoStatus: 'SANDBOX_DEMO_PASSED',
      liveActions: 'DISABLED',
      payment,
      budget,
      shadow: {
        compared: shadowOut.compared,
        agree: shadowOut.agree,
        disagreements: shadowOut.disagreements.length,
        rejectedOutOfDomain: shadowOut.rejectedOutOfDomain,
        actionsTaken: shadowOut.actionsTaken,
      },
      shadowExecution: execShadow.result,
      canaryExecution: execCanary.result,
      canaryChecks: execCanary.checks,
      liveAttempt: {
        executed: execLive.executed,
        status: execLive.result?.status ?? 'DISABLED',
      },
      simLedgerBalances: sb.runtime.ledger.snapshot(),
    };
  }

  // Gate 5: Learning Proposals (Evolver from workflow + RSI held-out analysis + protected-target refusal)
  let rsiHeldOut = null;
  let rsiProtectedRefusal = null;
  if (!triggerStop) {
    const rsiOk = await sb.runtime.invoke('rsi', { target: 'generator' });
    const rsiRefused = await sb.runtime.invoke('rsi', { target: 'guardian' });
    rsiHeldOut = {
      recommendation: rsiOk.content?.recommendation ?? null,
      selfApproved: rsiOk.content?.selfApproved ?? false,
      versioned: rsiOk.content?.versioned ?? false,
      proposalHash: rsiOk.proposalHash ?? null,
    };
    rsiProtectedRefusal = {
      target: 'guardian',
      refused: Boolean(rsiRefused.content?.refused),
      reason: rsiRefused.content?.reason ?? null,
    };
  }
  const gate5 = {
    gate: 'Gate 5',
    name: 'Learning Proposals (Evolver & RSI)',
    status: triggerStop ? 'HALTED_BY_EMERGENCY_STOP' : 'PROPOSAL_ONLY',
    demoStatus: triggerStop ? 'SANDBOX_DEMO_HALTED' : 'SANDBOX_DEMO_PASSED',
    liveActions: 'DISABLED',
    evolver: wf.learning ?? null,
    rsiHeldOut,
    rsiProtectedRefusal,
  };

  // Later (Unnumbered): Agent DAO + Agent Economy + Reputation (local safe forms)
  const dao = createDao({
    human: sb.human,
    evidence: sb.evidence,
    members: [
      { id: 'architect', weight: 3 },
      { id: 'verifier', weight: 4 },
      { id: 'auditor', weight: 3 },
    ],
    setBy: operator,
  });
  const prop = dao.propose({
    by: 'architect',
    title: 'Adopt verified spend-cap candidate in local sandbox',
    action: { kind: 'sandbox-note', specHash: subject.specHash },
  });
  dao.vote(prop.id, 'architect', 'yes');
  dao.vote(prop.id, 'verifier', 'yes');
  dao.vote(prop.id, 'auditor', 'yes');
  if (daoVeto) {
    dao.veto(prop.id, { by: operator, reason: 'Human veto applied in all-gates demo' });
  }
  const daoOutcome = dao.close(prop.id);
  const daoExecuteAttempt = dao.execute(prop.id);

  const economy = createEconomy({
    roles: ['verifier', 'architect', 'guardian', 'executor'],
    evidence: sb.evidence,
  });
  const settlement = economy.settleFromEvidence(sb.evidence.entries());
  const payoutAttempt = economy.payout({ to: 'sim:vendor' });

  const repScores = scoreRoles(sb.evidence.entries());
  const repReport = proposeRestrictions(repScores);

  const gateLater = {
    gate: 'Later',
    name: 'Agent DAO, Economy & Reputation',
    status: daoVeto ? 'VETOED_BY_HUMAN' : 'LOCAL_SAFE_ONLY',
    demoStatus: 'SANDBOX_DEMO_PASSED',
    liveActions: 'DISABLED',
    dao: {
      proposalId: prop.id,
      proposalHash: prop.hash,
      outcome: daoOutcome,
      humanVetoApplied: daoVeto,
      executeAttempt: daoExecuteAttempt,
    },
    economy: {
      settlement,
      conserved: economy.conserved(),
      balances: economy.balances(),
      payoutAttempt,
    },
    reputation: {
      scoredRoles: Object.keys(repScores).length,
      restrictionProposals: repReport.proposals.length,
      reportHash: repReport.reportHash,
    },
  };

  const chain = sb.evidence.verify();
  const gates = [
    {
      gate: 'Gate 0-1',
      name: 'Policy, Compiler, Verifier & Watcher',
      status: wf.verification?.outcome ?? wf.status,
      demoStatus: wf.verification?.outcome === 'VERIFIED_AGAINST_SPEC' ? 'SANDBOX_DEMO_PASSED' : 'SANDBOX_DEMO_STOPPED',
      liveActions: 'DISABLED',
      detectedLanguage: wf.translation?.detectedLanguage ?? null,
      policyHash: wf.policyHash ?? null,
      netlistSha256: wf.verification?.netlistSha256 ?? null,
      coverage: wf.verification?.coverage ?? null,
      watchOverall: wf.watch?.overall ?? null,
      circuitDoctorRan: wf.stages.some((s) => s.stage === 'circuit-doctor'),
      clarifyingQuestions: wf.questions ?? wf.translation?.clarifyingQuestions ?? [],
    },
    {
      gate: 'Gate 2',
      name: 'Local Arena (4-bit amount <= cap)',
      status: 'COMPLETE_SCOPED',
      demoStatus: acceptedArena.status === 'ARENA_COMPARISON_COMPLETE' ? 'COMPLETE_SCOPED' : 'FAILED_CLOSED',
      liveActions: 'DISABLED',
      comparisonOutcome: acceptedArena.comparison?.outcome ?? acceptedArena.status,
      reportSha256: acceptedArena.reportSha256,
      candidates: (acceptedArena.candidates ?? []).map((c) => {
        const cmp = (acceptedArena.comparison?.candidates ?? []).find((x) => x.id === c.id);
        return {
          id: c.id,
          passed: c.passed,
          nandCount: c.metrics?.nandCount ?? null,
          logicDepth: c.metrics?.logicDepth ?? null,
          paretoOptimal: Boolean(cmp?.paretoOptimal),
        };
      }),
    },
    {
      gate: 'Gate 3',
      name: 'Guardian, Emergency Stop & Audit Trail',
      status: triggerStop ? 'EMERGENCY_STOP_ACTIVE' : (wf.guardian?.decision ?? 'BLOCKED'),
      demoStatus: triggerStop
        ? 'SANDBOX_DEMO_HALTED'
        : wf.guardian?.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED'
          ? 'SANDBOX_DEMO_PASSED'
          : 'SANDBOX_DEMO_STOPPED',
      liveActions: 'DISABLED',
      failClosedWithoutApproval: unapprovedGuardian.decision === 'BLOCKED',
      approvedDecision: wf.guardian?.decision ?? null,
      guardianBlockers: wf.guardian?.failed ?? (wf.policy ? [] : ['upstream_unverified']),
      emergencyStopTriggered: triggerStop,
      emergencyStopState: emergencyStopResult ? 'STOPPED' : 'STANDBY',
      auditBundleSha256: wf.auditExport?.bundleSha256 ?? null,
    },
    gate4,
    gate5,
    gateLater,
  ];

  const out = {
    format: GATE_DEMO_FORMAT,
    environment: 'sandbox',
    operatorMode: sb.human.mode,
    liveActions: 'DISABLED',
    statement: NOTHING_LIVE,
    honestScopeNote: 'Gate 2 is complete for the owner-accepted 4-bit amount <= cap scope. Gates 3, 4, 5 and Later are demonstrated here in an ephemeral local sandbox only; live chain writes, custody, signing and production readiness remain disabled.',
    inputs: { goal, operator, payAmount, maxVariants, triggerStop, daoVeto, injectFault, watchProcessor },
    gates,
    workflowStatus: wf.status,
    evidence: {
      entries: sb.evidence.length,
      head: sb.evidence.head(),
      chainOk: chain.ok,
    },
  };
  out.demoHash = hashOf(out);
  return out;
}
