// Reputation scoring (unnumbered "Later" phase): a deterministic score per role from recorded evidence.
// Low scores produce PROPOSED permission restrictions. Nothing changes until a named human decides each
// proposal through the human console (decidePermissionChange); there are no automatic permission changes.
import { hashOf } from '../kernel/canon.js';

export const REPUTATION_FORMAT = 'tapemind-reputation/1';
export const SCORE_RULES = Object.freeze({ start: 100, completed: 1, failed: -2, permissionDenied: -10, maxScore: 150 });

export function scoreRoles(entries, rules = SCORE_RULES) {
  const s = {};
  const bump = (k, d) => { s[k] ??= { score: rules.start, completed: 0, failed: 0, permissionDenied: 0 }; s[k].score = Math.min(rules.maxScore, s[k].score + d); };
  for (const e of entries) {
    const role = e.data?.role;
    if (!role) continue;
    if (e.event === 'role_completed') { bump(role, rules.completed); s[role].completed++; }
    else if (e.event === 'role_failed') { bump(role, rules.failed); s[role].failed++; }
    else if (e.event === 'permission_denied') { bump(role, rules.permissionDenied); s[role].permissionDenied++; }
  }
  return s;
}

export function proposeRestrictions(scores, { threshold = 70 } = {}) {
  const proposals = Object.entries(scores).filter(([, v]) => v.score < threshold)
    .map(([role, v]) => ({ roleId: role, change: 'restrict', reason: `reputation ${v.score} below ${threshold} (${v.permissionDenied} permission denials, ${v.failed} failures)`, automatic: false }));
  const out = { format: REPUTATION_FORMAT, threshold, scores, proposals, note: 'Proposals only: a named human decides each one; nothing is changed automatically.' };
  out.reportHash = hashOf(out);
  return out;
}
