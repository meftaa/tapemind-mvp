// Self-healing (named product): detects SIMULATED failures (relay health, failed role runs, watcher
// warnings) and PROPOSES a reroute or a rollback. Nothing is applied automatically. A proposal is applied
// only in the sandbox and only with a genuine named human approval of that exact proposal; live
// switching, live rollback and endpoint rotation stay disabled. A rolled-back version must be re-verified.
import { hashOf, clone } from '../kernel/canon.js';

export const SELFHEAL_FORMAT = 'tapemind-selfheal/1';

export function detectAndPropose({ relayReport = null, evidenceEntries = [], watch = null, versions = null }) {
  const findings = []; const proposals = [];
  for (const f of relayReport?.failover ?? []) {
    findings.push({ kind: 'relay', relay: f.from, detail: f.reason });
    if (f.action === 'PROPOSE_REROUTE') proposals.push({ type: 'reroute', from: f.from, to: f.proposal.to, environment: 'sandbox', automatic: false });
    else proposals.push({ type: 'escalate', target: f.from, reason: f.reason, automatic: false });
  }
  const fails = evidenceEntries.filter((e) => e.event === 'role_failed');
  for (const e of fails) findings.push({ kind: 'role_failed', role: e.data.role, detail: e.data.code });
  if (fails.length) proposals.push({ type: 'pause-and-review', roles: [...new Set(fails.map((e) => e.data.role))], automatic: false });
  for (const c of watch?.checks ?? []) if (c.state !== 'OK') findings.push({ kind: 'watch', id: c.id, detail: c.detail });
  if (watch && watch.overall !== 'OK' && versions?.active?.()) {
    const prev = versions.history().filter((h) => h.type === 'promoted-sandbox').at(-1)?.previous;
    if (prev) proposals.push({ type: 'rollback', toVersion: prev, environment: 'sandbox', automatic: false, reverifyRequired: true });
    else proposals.push({ type: 'escalate', target: 'active version', reason: 'no earlier verified version to roll back to', automatic: false });
  }
  const out = { format: SELFHEAL_FORMAT, findings, proposals: proposals.map((p) => ({ ...p, proposalHash: hashOf(p) })), applied: [], note: 'Proposals only. Each needs a named human approval; live switching and endpoint rotation are disabled.' };
  out.reportHash = hashOf(out);
  return out;
}

/** Apply one proposal in the sandbox, only with a genuine human approval of that exact proposal. */
export function applyProposal({ proposal, approval, human, versions = null, routing = null, live = false }) {
  if (live) return { applied: false, status: 'DISABLED', reason: 'Live switching and live rollback are disabled in this build.' };
  const { proposalHash, ...body } = proposal ?? {};
  if (!proposal || hashOf(body) !== proposalHash) return { applied: false, status: 'REJECTED', reason: 'proposal was altered or is missing' };
  const scope = proposal.type === 'rollback' ? 'rollback' : 'reroute';
  const check = human ? human.verify(approval, { scope, subject: proposalHash }) : { ok: false, reason: 'no human console' };
  if (!check.ok) return { applied: false, status: 'NEEDS_HUMAN_APPROVAL', reason: check.reason };
  if (proposal.type === 'rollback') {
    if (!versions) return { applied: false, status: 'REJECTED', reason: 'no version store' };
    const r = versions.rollback(proposal.toVersion, { approvalCheck: check, reason: 'self-heal proposal approved by a human' });
    return { applied: r.ok, status: r.ok ? 'SANDBOX_ROLLBACK_DONE_REVERIFY_REQUIRED' : 'REJECTED', detail: r };
  }
  if (proposal.type === 'reroute') {
    if (!routing) return { applied: false, status: 'REJECTED', reason: 'no sandbox routing table' };
    routing.active = proposal.to;
    routing.history = [...(routing.history ?? []), clone({ from: proposal.from, to: proposal.to, approvalId: approval.id })];
    return { applied: true, status: 'SANDBOX_ROUTING_UPDATED', live: 'DISABLED' };
  }
  return { applied: false, status: 'NOTHING_TO_APPLY', reason: `proposal type '${proposal.type}' is for a human to act on` };
}
