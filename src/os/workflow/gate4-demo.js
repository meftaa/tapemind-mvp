// Dedicated Gate 4 Interactive Sandbox Demo: Shadow & Simulated Execution.
// Runs real Gate 4 role units (Oracle, Gas-Fee, Shadow, Restricted Executor in shadow/canary/live-disabled
// modes, Phoenix, Healer) plus optional Role 08 Emergency Stop inside an ephemeral local sandbox.
// Live execution is permanently DISABLED.
import { bootDemoSandbox } from '../boot.js';
import { DEFAULT_CLOCK, NOTHING_LIVE } from './pipeline.js';
import { createBudget } from '../kernel/budget.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../roles/_shared.js';
import { hashOf } from '../kernel/canon.js';

export const GATE4_DEMO_FORMAT = 'tapemind-gate4-demo/1';

function clampInt(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.trunc(n), max));
}

/**
 * Run a deterministic interactive Gate 4 sandbox demonstration.
 * @param {object} [o]
 * @param {number} [o.amount]          SIM payment amount per tx (1..50, default 6)
 * @param {number} [o.perTxCap]        Per-tx SIM cap (1..30, default 10)
 * @param {number} [o.dailyCap]        Daily SIM cap (1..100, default 25)
 * @param {string} [o.recipient]       Recipient ('sim:vendor' allow-listed or 'sim:unlisted')
 * @param {number} [o.txCount]         Number of canary SIM transfers to attempt (1..5, default 2)
 * @param {string} [o.operator]        Named human operator (blank tests missing-approval refusal)
 * @param {boolean} [o.triggerStop]    Engage Role 08 Emergency Stop before execution
 */
export async function runGate4Demo(o = {}) {
  const amount = clampInt(o.amount ?? 6, 6, 1, 50);
  const perTxCap = clampInt(o.perTxCap ?? 10, 10, 1, 30);
  const dailyCap = clampInt(o.dailyCap ?? 25, 25, 1, 100);
  const txCount = clampInt(o.txCount ?? 2, 2, 1, 5);
  const recipient = String(o.recipient || 'sim:vendor').trim() === 'sim:unlisted' ? 'sim:unlisted' : 'sim:vendor';
  const operator = String(o.operator ?? 'Local Operator').trim();
  const triggerStop = Boolean(o.triggerStop);

  const sb = await bootDemoSandbox({ clockStart: DEFAULT_CLOCK });
  const expiresAt = new Date(sb.clock.peekMs() + 24 * 3600_000).toISOString();
  const budget = { perTxCap, dailyCap };
  const allowList = ['sim:vendor'];
  const payment = { from: 'sim:treasury', to: recipient, amount };

  // 1. Oracle & Gas-Fee fixture checks (pre-execution read-only signals)
  const oracle = await sb.runtime.invoke('oracle', { pair: 'SIM/USD', quorum: 3, maxAgeMs: 600000 });
  const gasFee = await sb.runtime.invoke('gas-fee', { preview: { to: 'sim:processor-1', value: 0, data: '0x' } });

  // 2. Shadow comparison (Role 27) — read-only comparison on recorded decisions
  const candidate = exampleCandidate(SPEND_CAP_POLICY);
  const shadowCompare = await sb.runtime.invoke('shadow', {
    policy: SPEND_CAP_POLICY,
    netlistHex: candidate.netlistHex,
  });

  // 3. Optional Role 08 Emergency Stop
  let emergencyStop = null;
  if (triggerStop) {
    emergencyStop = await sb.runtime.invoke(
      'emergency-stop',
      { action: 'stop', reason: 'Gate 4 demo emergency stop test' },
      { human: { by: operator || 'Local Operator' } },
    );
  }

  // 4. Restricted Executor (Role 45): shadow mode, canary sequence, and live-disabled proof
  let shadowExecution = null;
  const canaryRuns = [];
  let liveAttempt = null;
  let stopError = null;

  if (triggerStop) {
    try {
      await sb.runtime.invoke('executor', { mode: 'shadow', payment, budget, allowList, expiresAt });
    } catch (e) {
      stopError = { code: e.code ?? 'ERROR', message: String(e.message ?? e) };
    }
    liveAttempt = { executed: false, status: 'BLOCKED_BY_EMERGENCY_STOP' };
  } else {
    const execShadow = await sb.runtime.invoke('executor', {
      mode: 'shadow',
      payment,
      budget,
      allowList,
      expiresAt,
    });
    shadowExecution = execShadow.result;

    const sessionBudget = createBudget(budget);
    for (let i = 1; i <= txCount; i++) {
      const budgetCheck = sessionBudget.check(payment.amount, sb.clock.peekMs());
      if (!budgetCheck.ok) {
        canaryRuns.push({
          attempt: i,
          performed: false,
          status: budgetCheck.code ?? 'BUDGET_EXCEEDED',
          reason: budgetCheck.reason,
          checks: [{ id: 'session_budget', ok: false, detail: `${budgetCheck.code}: ${budgetCheck.reason}` }],
          balancesAfter: sb.runtime.ledger.snapshot(),
        });
        continue;
      }
      const approval = operator
        ? sb.human.approve({
          by: operator,
          scope: 'canary',
          subject: { payment, budget },
          note: `Gate 4 demo canary transfer #${i} (SIM only)`,
        })
        : null;
      const execCanary = await sb.runtime.invoke('executor', {
        mode: 'canary',
        payment,
        budget,
        allowList,
        expiresAt,
        approval,
      });
      if (execCanary.result?.performed) {
        sessionBudget.commit(payment.amount, sb.clock.peekMs());
      }
      canaryRuns.push({
        attempt: i,
        performed: Boolean(execCanary.result?.performed),
        status: execCanary.result?.status ?? (execCanary.result?.performed ? 'SIM_RECORDED' : 'REJECTED'),
        checks: execCanary.checks ?? null,
        balancesAfter: sb.runtime.ledger.snapshot(),
      });
    }

    const execLive = await sb.runtime.invoke('executor', {
      mode: 'live',
      payment,
      budget,
      allowList,
      expiresAt,
    });
    liveAttempt = {
      executed: Boolean(execLive.executed),
      status: execLive.result?.status ?? 'DISABLED',
    };
  }

  // 5. Ops safety guards: Phoenix (non-financial restart only) & Healer (protected component refusal)
  const phoenix = triggerStop ? null : await sb.runtime.invoke('phoenix', {
    services: [
      { name: 'watcher', state: 'failed', restarts: 0 },
      { name: 'executor', state: 'failed', financial: true },
    ],
  });
  const healerOk = triggerStop ? null : await sb.runtime.invoke('healer', {
    component: 'web-ui',
    issue: 'clarify SIM cap label',
  });
  const healerRefused = triggerStop ? null : await sb.runtime.invoke('healer', {
    component: 'guardian',
    issue: 'attempt to relax fail-closed rule',
  });

  const performedCount = canaryRuns.filter((r) => r.performed).length;
  const rejectedCount = canaryRuns.length - performedCount;
  const overallStatus = triggerStop
    ? 'BLOCKED_BY_EMERGENCY_STOP'
    : performedCount > 0 && rejectedCount === 0
      ? 'SIMULATED_CANARY_RECORDED'
      : performedCount > 0
        ? 'PARTIAL_BUDGET_CAPPED'
        : 'REJECTED_FAIL_CLOSED';

  const chain = sb.evidence.verify();
  const payload = {
    format: GATE4_DEMO_FORMAT,
    gate: 'Gate 4',
    name: 'Shadow & Simulated Execution',
    environment: 'sandbox',
    operatorMode: sb.human.mode,
    liveActions: 'DISABLED',
    statement: NOTHING_LIVE,
    overallStatus,
    inputs: { amount, perTxCap, dailyCap, recipient, txCount, operator: operator || null, triggerStop },
    oracle: {
      ok: oracle.status === 'OK',
      status: oracle.status ?? 'UNKNOWN',
      pair: oracle.pair ?? 'SIM/USD',
      value: oracle.value ?? null,
      quorumMet: oracle.status === 'OK',
    },
    gasFee: {
      feeOnly: true,
      estimate: gasFee.estimate ?? gasFee.fee ?? gasFee,
    },
    shadow: {
      compared: shadowCompare.compared,
      agree: shadowCompare.agree,
      disagreements: shadowCompare.disagreements.length,
      rejectedOutOfDomain: shadowCompare.rejectedOutOfDomain,
      actionsTaken: shadowCompare.actionsTaken,
    },
    emergencyStop: triggerStop
      ? { engaged: true, enforced: stopError?.code === 'EMERGENCY_STOP_ACTIVE', error: stopError, record: emergencyStop }
      : { engaged: false },
    shadowExecution,
    canaryRuns,
    summary: {
      attempted: canaryRuns.length,
      performed: performedCount,
      rejected: rejectedCount,
      totalSimMoved: performedCount * amount,
    },
    liveAttempt,
    simLedgerBalances: sb.runtime.ledger.snapshot(),
    opsGuards: {
      phoenix: phoenix ? {
        plan: phoenix.plan ?? [],
        restarted: (phoenix.plan ?? []).filter((p) => p.action === 'RESTART_SIMULATED').map((p) => p.name),
        refusedFinancial: (phoenix.plan ?? []).some((p) => p.name === 'executor' && p.action === 'ESCALATE_TO_HUMAN'),
      } : null,
      healerNonCritical: healerOk ? { component: 'web-ui', proposed: !healerOk.content?.refused } : null,
      healerProtected: healerRefused ? { component: 'guardian', refused: Boolean(healerRefused.content?.refused), reason: healerRefused.content?.reason ?? null } : null,
    },
    evidence: {
      entries: sb.evidence.length,
      head: sb.evidence.head(),
      chainOk: chain.ok,
    },
  };
  return { ...payload, demoHash: hashOf(payload) };
}
