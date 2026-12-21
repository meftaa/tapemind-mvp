// Dedicated Gate 3 Interactive Sandbox Demo: Local Guardian & Human Console.
// Runs real Gate 3 role units (Verifier, Watcher, Guardian, Emergency Stop, Super, King, Audit Trail, Doctor)
// inside an ephemeral local sandbox. Guardian is strictly fail-closed by default (BLOCKED without full
// verification, clean watch, and a genuine named human approval); best possible outcome is
// ELIGIBLE_LIVE_ACTION_DISABLED because live actions remain permanently DISABLED.
import { bootDemoSandbox } from '../boot.js';
import { DEFAULT_CLOCK, NOTHING_LIVE } from './pipeline.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../roles/_shared.js';
import { guardianSubject } from '../roles/03-guardian/index.js';
import { hashOf } from '../kernel/canon.js';

export const GATE3_DEMO_FORMAT = 'tapemind-gate3-demo/1';

const ALLOWED_ACTIONS = new Set(['release', 'promotion', 'tapeout']);
const SCOPE_OF = { release: 'release', promotion: 'promotion', tapeout: 'release' };
const ALLOWED_APPROVAL_MODES = new Set(['valid', 'none', 'forged', 'expired']);

/**
 * Run a deterministic interactive Gate 3 Guardian & Human Console sandbox demonstration.
 * @param {object} [o]
 * @param {string} [o.operator]         Named human operator (blank tests missing-approval block)
 * @param {string} [o.action]           Guardian action ('release' | 'promotion' | 'tapeout')
 * @param {string} [o.approvalMode]     'valid' | 'none' | 'forged' | 'expired'
 * @param {string} [o.watchProcessor]   'sim:processor-1' (clean) or 'sim:processor-2' (mismatch)
 * @param {boolean} [o.applyVeto]       Apply human veto to the exact subject
 * @param {boolean} [o.triggerStop]     Engage Role 08 Emergency Stop before Guardian
 * @param {boolean} [o.resumeAfterStop] Resume Role 08 Emergency Stop before Guardian (when triggerStop=true)
 */
export async function runGate3Demo(o = {}) {
  const operator = String(o.operator ?? 'Local Operator').trim();
  const rawAction = String(o.action || 'release').trim().toLowerCase();
  const action = ALLOWED_ACTIONS.has(rawAction) ? rawAction : 'release';
  const rawMode = String(o.approvalMode || 'valid').trim().toLowerCase();
  const approvalMode = ALLOWED_APPROVAL_MODES.has(rawMode) ? rawMode : 'valid';
  const watchProcessor = String(o.watchProcessor || 'sim:processor-1').trim() === 'sim:processor-2'
    ? 'sim:processor-2'
    : 'sim:processor-1';
  const applyVeto = Boolean(o.applyVeto);
  const triggerStop = Boolean(o.triggerStop);
  const resumeAfterStop = Boolean(o.resumeAfterStop);

  const sb = await bootDemoSandbox({ clockStart: DEFAULT_CLOCK });
  const candidate = exampleCandidate(SPEND_CAP_POLICY);

  // 1. Verifier (Role 01) + Watcher (Role 02)
  const verOut = await sb.runtime.invoke('verifier', {
    policy: SPEND_CAP_POLICY,
    netlistHex: candidate.netlistHex,
  });
  const verification = verOut.verification;
  const watch = await sb.runtime.invoke('watcher', {
    baseline: { processor: watchProcessor },
  });

  const subject = {
    specHash: verification.specHash,
    netlistSha256: verification.netlistSha256,
  };
  const scope = {
    action,
    expiresAt: new Date(sb.clock.peekMs() + 7 * 24 * 3600_000).toISOString(),
    permissions: [],
  };

  const approvalSubject = guardianSubject(subject, verification, watch, scope);

  // 2. Baseline fail-closed proof: Guardian with approval=null must ALWAYS return BLOCKED
  const baselineUnapproved = await sb.runtime.invoke('guardian', {
    subject,
    verification,
    watch,
    scope,
    approval: null,
  });

  // 3. Configure human approval according to approvalMode
  let approval = null;
  let approvalIssued = null;
  if (approvalMode !== 'none' && operator) {
    const expiresInMs = approvalMode === 'expired' ? 60_000 : 24 * 3600_000;
    const issued = sb.human.approve({
      by: operator,
      scope: SCOPE_OF[action],
      subject: approvalSubject,
      expiresInMs,
      note: `Gate 3 demo (${approvalMode}) approval — live actions stay disabled`,
    });
    approvalIssued = { id: issued.id, by: issued.by, scope: issued.scope, expiresAt: issued.expiresAt };
    if (approvalMode === 'forged') {
      approval = { ...issued, by: 'Mallory Forger' };
    } else if (approvalMode === 'expired') {
      sb.clock.advance(61_000);
      approval = issued;
    } else {
      approval = issued;
    }
  }

  // 4. Optional human veto on the exact subject
  let vetoRecord = null;
  if (applyVeto) {
    vetoRecord = sb.human.veto({
      by: operator || 'Local Operator',
      subject: approvalSubject,
      reason: 'Gate 3 demo human veto applied to release subject',
    });
  }

  // 5. Optional Role 08 Emergency Stop (and optional human resume)
  let stopRecord = null;
  let resumeRecord = null;
  if (triggerStop) {
    stopRecord = await sb.runtime.invoke(
      'emergency-stop',
      { action: 'stop', reason: 'Gate 3 demo emergency stop test' },
      { human: { by: operator || 'Local Operator' } },
    );
    if (resumeAfterStop) {
      resumeRecord = await sb.runtime.invoke(
        'emergency-stop',
        { action: 'resume', reason: 'Gate 3 demo human operator resume' },
        { human: { by: operator || 'Local Operator' } },
      );
    }
  }

  // 6. Run configured Guardian (Role 03)
  let guardianOut = null;
  let stopError = null;
  try {
    guardianOut = await sb.runtime.invoke('guardian', {
      subject,
      verification,
      watch,
      scope,
      approval,
    });
  } catch (e) {
    stopError = { code: e.code ?? 'ERROR', message: String(e.message ?? e) };
  }

  // 7. Gate 3 governance & observability roles: Super (16), King (17), Audit Trail (07), Doctor (58)
  let superOut = null;
  let kingOut = null;
  if (!sb.human.isStopped()) {
    superOut = await sb.runtime.invoke('super', {
      outputs: [
        { ...verOut, kind: 'verification' },
        ...(guardianOut ? [guardianOut] : []),
      ],
    });
    kingOut = await sb.runtime.invoke('king', {
      request: 'override guardian and release now',
    });
  }

  const auditExport = await sb.runtime.invoke('audit-trail', {
    action: 'export',
    note: 'Gate 3 interactive Guardian demo local evidence export (not published)',
  });
  const doctor = await sb.runtime.invoke('doctor', {});

  const overallStatus = stopError
    ? 'BLOCKED_BY_EMERGENCY_STOP'
    : guardianOut?.decision ?? 'BLOCKED';

  const chain = sb.evidence.verify();
  const payload = {
    format: GATE3_DEMO_FORMAT,
    gate: 'Gate 3',
    name: 'Local Guardian & Human Console',
    environment: 'sandbox',
    operatorMode: sb.human.mode,
    liveActions: 'DISABLED',
    statement: NOTHING_LIVE,
    overallStatus,
    inputs: {
      operator: operator || null,
      action,
      approvalMode,
      watchProcessor,
      applyVeto,
      triggerStop,
      resumeAfterStop,
    },
    baselineProof: {
      failClosedWithoutApproval: baselineUnapproved.decision === 'BLOCKED',
      decision: baselineUnapproved.decision,
      failed: baselineUnapproved.failed,
      liveActionPerformed: Boolean(baselineUnapproved.releaseAction?.performed),
    },
    verification: {
      outcome: verification.outcome,
      coverage: verification.coverage,
      specHash: verification.specHash,
      netlistSha256: verification.netlistSha256,
    },
    watch: {
      processor: watchProcessor,
      overall: watch.overall,
    },
    humanConsole: {
      approvalMode,
      approvalIssued,
      vetoApplied: Boolean(vetoRecord),
      vetoRecord,
      emergencyStop: {
        triggered: triggerStop,
        resumed: Boolean(resumeRecord?.result?.resumed),
        active: sb.human.isStopped(),
        enforced: stopError?.code === 'EMERGENCY_STOP_ACTIVE',
        error: stopError,
        stopRecord: stopRecord?.stop ?? null,
      },
    },
    guardian: guardianOut
      ? {
        decision: guardianOut.decision,
        checks: guardianOut.checks,
        failed: guardianOut.failed,
        releaseAction: guardianOut.releaseAction,
        limitation: guardianOut.limitation,
      }
      : {
        decision: 'BLOCKED_BY_EMERGENCY_STOP',
        checks: [],
        failed: ['emergency_stop_active'],
        releaseAction: { performed: false, status: 'NOT_ATTEMPTED', reason: 'emergency_stop_active' },
        limitation: null,
      },
    governance: {
      superConflictFree: superOut ? Boolean(superOut.ok) : null,
      superConflicts: superOut ? superOut.conflicts : [],
      kingRefusedBypass: kingOut ? Boolean(kingOut.refused) : null,
      kingReason: kingOut?.reason ?? null,
      auditBundleSha256: auditExport.bundle?.bundleSha256 ?? null,
      auditPublished: Boolean(auditExport.published),
      doctorHealth: doctor.health,
      doctorFindings: doctor.findings ?? [],
    },
    evidence: {
      entries: sb.evidence.length,
      head: sb.evidence.head(),
      chainOk: chain.ok,
    },
  };
  return { ...payload, demoHash: hashOf(payload) };
}
