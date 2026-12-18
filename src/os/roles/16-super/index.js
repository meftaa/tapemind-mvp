// Role 16 — Super (P2, deterministic, disabled until condition). Conflict checker across role outputs
// and task plans: contradictory decisions about one subject, two tasks writing the same artifact,
// verification/guardian disagreement, and outputs that claim an authority they do not have.
// Built and tested in the sandbox; second coordination layer stays off until the owner enables it.
import { report } from '../_shared.js';
import { hashOf } from '../../kernel/canon.js';

export async function run(input, ctx) {
  const outs = input.outputs ?? [];
  const conflicts = [];
  const bySubject = new Map();
  for (const o of outs) {
    if (o.authority && o.authority !== 'none') conflicts.push({ type: 'AUTHORITY_CLAIM', role: o.role, detail: `output claims authority '${o.authority}'` });
    const subj = o.subject ? hashOf(o.subject) : null;
    if (subj && o.decision) { const prev = bySubject.get(subj); if (prev && prev.decision !== o.decision) conflicts.push({ type: 'CONTRADICTORY_DECISIONS', roles: [prev.role, o.role], detail: `${prev.decision} vs ${o.decision}` }); bySubject.set(subj, o); }
  }
  const v = outs.find((o) => o.kind === 'verification'); const g = outs.find((o) => o.kind === 'guardian-decision');
  if (v && g && v.verification?.outcome !== 'VERIFIED_AGAINST_SPEC' && g.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED') conflicts.push({ type: 'GATE_DISAGREEMENT', detail: 'Guardian eligible while the verifier did not verify' });
  const writers = new Map();
  for (const t of input.tasks ?? []) for (const w of t.writes ?? []) { if (writers.has(w)) conflicts.push({ type: 'WRITE_CONFLICT', artifact: w, tasks: [writers.get(w), t.id] }); else writers.set(w, t.id); }
  ctx.log('conflict_check', { conflicts: conflicts.length });
  return report(ctx, 'conflict-check', { conflicts, ok: conflicts.length === 0, resolution: 'Conflicts are escalated to Main and a human; Super never decides them.', enabled: 'sandbox only (disabled until condition)' });
}

export async function example() { return { outputs: [{ role: 'a', subject: { x: 1 }, decision: 'BLOCKED', authority: 'none' }, { role: 'b', subject: { x: 1 }, decision: 'ELIGIBLE_LIVE_ACTION_DISABLED', authority: 'none' }] }; }
