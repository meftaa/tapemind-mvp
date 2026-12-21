// End-to-end local workflow (sandbox only):
//   human goal + limits -> Translator -> Brain plan -> Main orchestration (Super conflict check)
//   -> [named human approves the exact policy] -> Architect candidates -> NAND optimisation -> Arena
//   -> (Circuit Doctor on failures; repairs re-enter the Arena) -> Verifier + Watcher
//   -> [named human approves release of the exact subject] -> Guardian decision -> Audit Trail export
//   -> Evolver learning proposal -> local version store (sandbox pointer only).
// Every role runs through the sandbox runtime and its permission checks. Human steps are taken ONLY by
// the named operator passed in by the person running the workflow; roles never approve anything.
// The best possible end state is ELIGIBLE_LIVE_ACTION_DISABLED: nothing is released, taped out,
// promoted live, signed, transacted, deployed or published.
import { bootSandbox } from '../boot.js';
import { policyHash, normalizePolicy } from '../circuit/policy.js';
import { createVersionStore } from '../circuit/versions.js';
import { guardianSubject } from '../roles/03-guardian/index.js';
import { hashOf } from '../kernel/canon.js';

export const WORKFLOW_FORMAT = 'tapemind-os-workflow/1';
export const NOTHING_LIVE = 'Nothing was deployed, taped out, promoted live, signed, transacted, connected to a live wallet or published. This was a local sandbox simulation.';
export const DEFAULT_CLOCK = '2026-01-01T00:15:00.000Z';

function corrupt(hex) {
  const b = Buffer.from(hex.replace(/^0x/, ''), 'hex');
  b[b.length - 1] = b[b.length - 1] === 2 ? 3 : 2; // rewire the output gate's last operand
  return '0x' + b.toString('hex');
}

/**
 * @param {object} o
 * @param {string} o.goal              English, Bangla or Chinese goal.
 * @param {object} [o.limits]          Caller limits (maxVariants, budget notes).
 * @param {string|null} [o.operator]   Named human operator. Without one the workflow stops at the first human gate.
 * @param {object} [o.decisions]       { policy: true|false, release: true|false, promotion: true|false } — the operator's choices.
 * @param {object} [o.policy]          Optional reviewed policy to use instead of the Translator draft (still needs human approval).
 * @param {string} [o.watchProcessor]  Fixture processor to watch (default sim:processor-1; sim:processor-2 has the unresolved mismatch).
 * @param {boolean} [o.injectFault]    Corrupt one optimised candidate to exercise fail-closed + Circuit Doctor.
 * @param {object} [o.sandbox]         An already booted sandbox (else one is booted).
 */
export async function runWorkflow(o = {}) {
  const sb = o.sandbox ?? await bootSandbox({ clockStart: o.clockStart ?? DEFAULT_CLOCK });
  const { runtime: rt, human, evidence, clock } = sb;
  const stages = [];
  const humanGates = [];
  const out = { format: WORKFLOW_FORMAT, operatorMode: human.mode, environment: 'sandbox', goal: String(o.goal ?? ''), limits: o.limits ?? {}, stages, humanGates, liveActions: 'DISABLED', statement: NOTHING_LIVE };
  const finish = (status, extra = {}) => {
    Object.assign(out, extra, { status });
    out.evidence = { entries: evidence.length, head: evidence.head(), chain: evidence.verify() };
    out.runtime = rt.status();
    out.workflowHash = hashOf({ ...out, runtime: undefined });
    return out;
  };
  const stage = (name, result) => { stages.push({ stage: name, ...result }); return result; };
  if (human.isStopped()) return finish('STOPPED_BY_HUMAN', { stop: human.stopRecord() });
  const maxVariants = Math.max(1, Math.min(Number(o.limits?.maxVariants ?? o.maxVariants ?? 24), 100));

  // 1. Plan + translate, run by Main (dependency order, error handling, status view).
  const planRun = await rt.invoke('main', { tasks: [
    { id: 'plan', role: 'brain', input: { goal: o.goal, limits: o.limits ?? {}, maxVariants } },
    { id: 'draft', role: 'translator', deps: ['plan'], input: { goal: o.goal } },
  ] });
  stage('plan-and-translate', { by: 'main', statusView: planRun.statusView });
  const plan = planRun.outputs.plan; const draft = planRun.outputs.draft;
  out.plan = plan?.content?.tasks?.map((t) => ({ id: t.id, role: t.role, deps: t.deps, approval: t.approval }));
  out.translation = draft?.content ?? null;
  const policy = o.policy ? normalizePolicy(o.policy) : draft?.content?.draftPolicy;
  if (!policy) return finish('NEEDS_CLARIFICATION', { questions: draft?.content?.clarifyingQuestions ?? ['The goal could not be translated.'] });
  const pHash = policyHash(policy);
  out.policy = policy; out.policyHash = pHash;

  // 2. Human gate: the operator approves the exact policy hash (never a role).
  if (!o.operator || !o.decisions?.policy) {
    humanGates.push({ gate: 'policy', subject: pHash, state: 'WAITING_FOR_HUMAN' });
    return finish('WAITING_FOR_HUMAN_POLICY_APPROVAL', { questions: draft?.content?.clarifyingQuestions ?? [] });
  }
  const policyApproval = human.approve({ by: o.operator, scope: 'policy', subject: pHash, note: 'workflow policy approval' });
  humanGates.push({ gate: 'policy', subject: pHash, state: 'APPROVED', by: o.operator, approvalId: policyApproval.id });

  // 3. Candidates -> NAND optimisation -> Arena, run by Main.
  const build = await rt.invoke('main', { tasks: [
    { id: 'candidates', role: 'architect', input: { policy, approval: policyApproval, maxVariants } },
    { id: 'optimize', role: 'nand', deps: ['candidates'], input: { policy, candidates: { $from: 'candidates', path: 'candidates' } } },
  ] });
  stage('candidates-and-optimise', { by: 'main', statusView: build.statusView });
  if (build.statusView.some((s) => s.state !== 'DONE')) return finish('FAILED_IN_SANDBOX', { failedStage: 'candidates-and-optimise' });
  let cands = build.outputs.optimize.candidates.map((c) => ({ id: c.id, netlistHex: c.netlistHex }));
  out.architect = { status: build.outputs.candidates.status, tried: build.outputs.candidates.tried, distinct: build.outputs.candidates.distinct, failures: build.outputs.candidates.failures.length };
  if (o.injectFault && cands.length) cands[0] = { id: `${cands[0].id}-faulty`, netlistHex: corrupt(cands[0].netlistHex) };

  let arena = await rt.invoke('arena', { policy, candidates: cands });
  stage('arena', { by: 'arena', passed: arena.arena.passed, failed: arena.arena.failed, advisoryPick: arena.arena.advisoryPick, acceptedGate2Arena: arena.acceptedGate2Arena?.status ?? null });

  // 4. Circuit Doctor on failed candidates; repairs are NEW untrusted candidates that re-enter the Arena.
  const failed = arena.arena.candidates.filter((c) => c.status === 'FAILED_CLOSED').slice(0, 3);
  const learnOutcomes = failed.map((f) => ({ kind: 'counterexample', candidate: f.id, values: f.firstCounterexample ?? null, error: f.error ?? null }));
  if (failed.length) {
    const doc = await rt.invoke('main', { tasks: failed.map((f, i) => ({ id: `doctor-${i}`, role: 'circuit-doctor', input: { policy, netlistHex: cands.find((c) => c.id === f.id).netlistHex, maxRepairs: 2 } })) });
    const repairs = [];
    failed.forEach((f, i) => (doc.outputs[`doctor-${i}`]?.content?.repairs ?? []).forEach((r, k) => repairs.push({ id: `repair-${f.id}-${k + 1}`, netlistHex: r.netlistHex })));
    stage('circuit-doctor', { by: 'main', diagnosed: failed.map((f) => f.id), findings: failed.map((_, i) => doc.outputs[`doctor-${i}`]?.content?.diagnosis?.finding), repairsProposed: repairs.length, note: 'Repairs are new untrusted candidates and were re-checked from scratch.' });
    if (repairs.length) {
      cands = [...cands.filter((c) => !failed.some((f) => f.id === c.id)), ...repairs];
      arena = await rt.invoke('arena', { policy, candidates: cands });
      stage('arena-recheck', { by: 'arena', passed: arena.arena.passed, failed: arena.arena.failed, advisoryPick: arena.arena.advisoryPick });
    }
  }
  out.arena = { passed: arena.arena.passed, failed: arena.arena.failed, paretoFront: arena.arena.paretoFront, advisoryPick: arena.arena.advisoryPick, acceptedGate2Arena: arena.acceptedGate2Arena };
  if (!arena.arena.advisoryPick) return finish('NO_PASSING_CANDIDATE');
  const pick = cands.find((c) => c.id === arena.arena.advisoryPick);

  // 5. Deterministic verification + watch + conflict check, run by Main.
  const check = await rt.invoke('main', { tasks: [
    { id: 'verify', role: 'verifier', input: { policy, netlistHex: pick.netlistHex } },
    { id: 'watch', role: 'watcher', input: { baseline: { processor: o.watchProcessor ?? 'sim:processor-1' } } },
  ] });
  stage('verify-and-watch', { by: 'main', statusView: check.statusView });
  if (check.statusView.some((s) => s.state !== 'DONE')) return finish('FAILED_IN_SANDBOX', { failedStage: 'verify-and-watch' });
  const ver = check.outputs.verify.verification; const watch = check.outputs.watch;
  out.verification = { outcome: ver.outcome, specHash: ver.specHash, netlistSha256: ver.netlistSha256, coverage: ver.coverage, reportHash: ver.reportHash };
  out.watch = { overall: watch.overall, checks: watch.checks };
  const subject = { specHash: ver.specHash, netlistSha256: ver.netlistSha256 };

  // 6. Version store: record the pick (sandbox history).
  const versions = o.versions ?? createVersionStore();
  const v = versions.add({ ...subject, origin: `arena advisory pick ${pick.id}` });
  if (ver.verified) versions.markVerified(v.version, ver.reportHash);

  // 7. Human gate: release approval of the exact subject; then Guardian decides (fail closed).
  const expiresAt = new Date(clock.peekMs() + 7 * 24 * 3600_000).toISOString();
  const scope = { action: 'release', expiresAt, permissions: [] };
  const relSubject = guardianSubject(subject, ver, watch, scope);
  let releaseApproval = null;
  if (o.decisions?.release && ver.verified) {
    releaseApproval = human.approve({ by: o.operator, scope: 'release', subject: relSubject, note: 'workflow release approval (live release stays disabled)' });
    humanGates.push({ gate: 'release', subject: hashOf(relSubject), state: 'APPROVED', by: o.operator, approvalId: releaseApproval.id });
  } else humanGates.push({ gate: 'release', subject: hashOf(relSubject), state: ver.verified ? 'NOT_GIVEN' : 'NOT_REQUESTED_UNVERIFIED' });
  const gate = await rt.invoke('main', { tasks: [
    { id: 'gate', role: 'guardian', input: { subject, verification: ver, watch, scope, approval: releaseApproval } },
    { id: 'conflicts', role: 'super', deps: ['gate'], input: { outputs: [{ ...check.outputs.verify, kind: 'verification' }, { $from: 'gate' }] } },
  ] });
  stage('guardian-and-conflicts', { by: 'main', statusView: gate.statusView });
  const g = gate.outputs.gate;
  out.guardian = { decision: g.decision, subject: g.subject, operatorMode: g.operatorMode, failed: g.failed, releaseAction: g.releaseAction, limitation: g.limitation };
  out.conflicts = gate.outputs.conflicts?.conflicts ?? null;

  // 8. Sandbox promotion (pointer only) needs Guardian eligibility AND a separate named human promotion approval.
  if (g.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED' && o.decisions?.promotion) {
    const promoSubject = guardianSubject(subject, ver, watch, { ...scope, action: 'promotion' });
    const pa = human.approve({ by: o.operator, scope: 'promotion', subject: promoSubject, note: 'sandbox pointer promotion' });
    humanGates.push({ gate: 'promotion', subject: hashOf(promoSubject), state: 'APPROVED', by: o.operator, approvalId: pa.id });
    out.promotion = versions.promote(v.version, { guardianDecision: g, approvalCheck: human.verify(pa, { scope: 'promotion', subject: promoSubject }) });
  } else out.promotion = { ok: false, reason: g.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED' ? 'no promotion approval given' : 'Guardian did not find the subject eligible' };
  out.versions = versions.export();

  // 9. Evidence record + local export, then a learning proposal (proposal only).
  const tail = await rt.invoke('main', { tasks: [
    { id: 'record', role: 'audit-trail', input: { action: 'append', event: 'workflow_outcome', data: { policyHash: pHash, subject, decision: g.decision } } },
    { id: 'export', role: 'audit-trail', deps: ['record'], input: { action: 'export', note: 'workflow evidence (local export, not published)' } },
    { id: 'learn', role: 'evolver', deps: ['export'], input: { policy, currentNandCount: arena.arena.paretoFront[0]?.nandCount ?? Infinity, budget: 12, outcomes: learnOutcomes } },
  ] });
  stage('record-and-learn', { by: 'main', statusView: tail.statusView });
  const bundle = tail.outputs.export?.bundle;
  out.auditExport = bundle ? { format: bundle.format, count: bundle.count, head: bundle.head, chainOk: bundle.chain.ok, bundleSha256: bundle.bundleSha256, publication: bundle.publication } : null;
  out.auditBundle = o.includeBundle ? bundle : undefined;
  out.learning = tail.outputs.learn ? { authority: tail.outputs.learn.authority, proposals: tail.outputs.learn.content.proposals.map((p) => ({ netlistSha256: p.netlistSha256, nandCount: p.nandCount })), lessons: tail.outputs.learn.content.lessons, finding: tail.outputs.learn.content.finding, searched: tail.outputs.learn.content.searched, proposalHash: tail.outputs.learn.proposalHash, trusted: false, note: 'Learning proposal only: it must go back through Arena, Verifier, Guardian and a named human.' } : null;

  const status = g.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED' ? 'ELIGIBLE_LIVE_ACTION_DISABLED'
    : !ver.verified ? 'BLOCKED_UNVERIFIED'
      : !releaseApproval ? 'WAITING_FOR_HUMAN_RELEASE_APPROVAL' : 'BLOCKED_BY_GUARDIAN';
  return finish(status);
}
