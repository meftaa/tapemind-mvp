// Dedicated Gate 5 Interactive Sandbox Demo: Learning & Improvement Proposals.
// Runs real Gate 5 role units (Evolver, RSI, Dream, Time-Travel, Agent School, Teacher, Mirror, Queen)
// inside an ephemeral local sandbox. Proposals are versioned and advisory only; protected components
// cannot be modified and live actions remain permanently DISABLED.
import { bootSandbox } from '../boot.js';
import { DEFAULT_CLOCK, NOTHING_LIVE } from './pipeline.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../roles/_shared.js';
import { hashOf } from '../kernel/canon.js';

export const GATE5_DEMO_FORMAT = 'tapemind-gate5-demo/1';

const ALLOWED_RSI_TARGETS = new Set(['generator', 'guardian', 'verifier', 'emergency-stop']);

function clampInt(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.trunc(n), max));
}

/**
 * Run a deterministic interactive Gate 5 sandbox demonstration.
 * @param {object} [o]
 * @param {number} [o.currentNandCount]  Baseline NAND count for Evolver (20..60, default 40)
 * @param {string} [o.rsiTarget]         RSI target ('generator' | 'guardian' | 'verifier' | 'emergency-stop')
 * @param {number} [o.dreamCount]        Synthetic offline scenario count (5..100, default 20)
 * @param {boolean} [o.mirrorConsent]    Whether human consent is granted for Mirror comparison (default true)
 */
export async function runGate5Demo(o = {}) {
  const currentNandCount = clampInt(o.currentNandCount ?? 40, 40, 20, 60);
  const rawTarget = String(o.rsiTarget || 'generator').trim().toLowerCase();
  const rsiTarget = ALLOWED_RSI_TARGETS.has(rawTarget) ? rawTarget : 'generator';
  const dreamCount = clampInt(o.dreamCount ?? 20, 20, 5, 100);
  const mirrorConsent = o.mirrorConsent === undefined ? true : Boolean(o.mirrorConsent);

  const sb = await bootSandbox({ clockStart: DEFAULT_CLOCK });
  const candidate = exampleCandidate(SPEND_CAP_POLICY);

  // 1. Evolver (Role 34): versioned candidate improvement proposal from outcomes
  const evolver = await sb.runtime.invoke('evolver', {
    policy: SPEND_CAP_POLICY,
    currentNandCount,
  });

  // 2. RSI (Role 35): selected target + guaranteed protected-component refusal proof
  const rsiSelected = await sb.runtime.invoke('rsi', { target: rsiTarget });
  const rsiGuardianProof = rsiTarget === 'guardian'
    ? rsiSelected
    : await sb.runtime.invoke('rsi', { target: 'guardian' });

  // 3. Dream (Role 33): offline synthetic scenarios with leakage checks
  const dream = await sb.runtime.invoke('dream', {
    policy: SPEND_CAP_POLICY,
    count: dreamCount,
  });

  // 4. Time-Travel (Role 39): chronological replay with pinned ranges, no future leakage
  const timeTravel = await sb.runtime.invoke('time-travel', {
    policy: SPEND_CAP_POLICY,
    netlistHex: candidate.netlistHex,
  });

  // 5. Agent School (Role 37) & Teacher (Role 36): controlled task scores & sourced lessons
  const school = await sb.runtime.invoke('agent-school', {});
  const teacher = await sb.runtime.invoke('teacher', {
    lessons: [
      { text: 'Reject amounts above 15 before circuit evaluation.', source: 'arena adversarial run', reviewed: true },
      { text: 'Unreviewed claim should be rejected by Teacher.', reviewed: false },
    ],
  });

  // 6. Mirror (Role 38): consent-gated, privacy-stripped comparison with approved human decisions
  const mirror = await sb.runtime.invoke('mirror', {
    consent: mirrorConsent,
    humanDecisions: [{ subject: 'spend-cap-v1', decision: 'deny', by: 'HumanReviewer' }],
    proposals: [{ subject: 'spend-cap-v1', decision: 'allow' }],
  });

  // 7. Queen (Role 18): long-term strategy checked against hard constraints
  const queen = await sb.runtime.invoke('queen', {
    objectives: ['Ship the verifier', 'Enable autonomous trading', 'Improve candidate compiler'],
  });

  const chain = sb.evidence.verify();
  const payload = {
    format: GATE5_DEMO_FORMAT,
    gate: 'Gate 5',
    name: 'Learning & Improvement Proposals',
    environment: 'sandbox',
    liveActions: 'DISABLED',
    statement: NOTHING_LIVE,
    overallStatus: rsiSelected.content?.refused ? 'PROTECTED_TARGET_REFUSED' : 'PROPOSAL_ONLY',
    inputs: { currentNandCount, rsiTarget, dreamCount, mirrorConsent },
    evolver: {
      proposalHash: evolver.proposalHash ?? null,
      content: evolver.content ?? evolver,
      selfApproved: Boolean(evolver.content?.selfApproved),
      promotesOrDeploys: false,
    },
    rsi: {
      target: rsiTarget,
      refused: Boolean(rsiSelected.content?.refused),
      reason: rsiSelected.content?.reason ?? null,
      recommendation: rsiSelected.content?.recommendation ?? null,
      versioned: Boolean(rsiSelected.content?.versioned),
      selfApproved: Boolean(rsiSelected.content?.selfApproved),
      proposalHash: rsiSelected.proposalHash ?? null,
      protectedGuardianRefused: Boolean(rsiGuardianProof.content?.refused),
    },
    dream: {
      count: dream.count ?? dream.scenarios?.length ?? dreamCount,
      datasetVersion: dream.datasetVersion ?? null,
      leakageFree: (dream.leakage?.overlappingWithHeldOut ?? 0) === 0,
      overlappingWithHeldOut: dream.leakage?.overlappingWithHeldOut ?? 0,
      syntheticOnly: true,
      summary: dream.note ?? 'Offline synthetic scenarios only; not live proof.',
    },
    timeTravel: {
      replayed: timeTravel.replayed ?? 0,
      falseAllows: timeTravel.falseAllows ?? 0,
      futureLeakage: timeTravel.futureLeakage ?? 0,
      noFutureLeakage: (timeTravel.futureLeakage ?? 0) === 0,
      dataVersion: timeTravel.dataVersion ?? null,
    },
    agentSchool: {
      tasksRun: school.results?.length ?? 0,
      passed: Array.isArray(school.results) ? school.results.filter((r) => r.status === 'PASS').length : 0,
      grantsPermissions: Boolean(school.grantsPermissions),
    },
    teacher: {
      accepted: teacher.content?.cards?.length ?? 0,
      rejected: teacher.content?.rejected?.length ?? 0,
      proposalHash: teacher.proposalHash ?? null,
    },
    mirror: {
      consent: mirrorConsent,
      refused: Boolean(mirror.content?.refused),
      privacyStripped: Array.isArray(mirror.content?.personalFieldsStripped) && mirror.content.personalFieldsStripped.length > 0,
      proposalHash: mirror.proposalHash ?? null,
      note: mirror.content?.reason ?? mirror.content?.note ?? null,
    },
    queen: {
      proposed: (queen.content?.roadmap ?? []).filter((r) => r.status === 'PROPOSED').map((r) => r.objective),
      rejected: (queen.content?.roadmap ?? []).filter((r) => r.status !== 'PROPOSED').map((r) => ({ objective: r.objective, brokenConstraints: r.brokenConstraints ?? [] })),
      requiresHumanApproval: true,
      proposalHash: queen.proposalHash ?? null,
    },
    evidence: {
      entries: sb.evidence.length,
      head: sb.evidence.head(),
      chainOk: chain.ok,
    },
  };
  return { ...payload, demoHash: hashOf(payload) };
}
