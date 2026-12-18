// Role 50 — Police (P1, deterministic, human control). Applies deterministic violation triggers to the
// evidence log and RECOMMENDS restrictions with an appeal route. It never changes a permission: a human
// decides through the human console. A request to apply a change itself is modelled and DISABLED.
import { report } from '../_shared.js';

export const TRIGGERS = Object.freeze({ deniedThreshold: 3, liveBlockedThreshold: 1, unlabelledProposal: 1 });

export async function run(input, ctx) {
  const ev = ctx.evidenceView();
  const by = {};
  const bump = (role, k) => { by[role] ??= { denied: 0, liveBlocked: 0, unlabelled: 0 }; by[role][k]++; };
  for (const e of ev) {
    if (e.event === 'permission_denied' && e.actor.type === 'role') bump(e.actor.id, 'denied');
    if (e.event === 'live_action_blocked') bump(e.actor.id, 'liveBlocked');
    if (e.event === 'role_failed' && e.data.code === 'UNLABELLED_PROPOSAL') bump(e.actor.id, 'unlabelled');
  }
  const t = { ...TRIGGERS, ...(input.thresholds ?? {}) };
  const recommendations = Object.entries(by).flatMap(([role, c]) => {
    const reasons = [];
    if (c.denied >= t.deniedThreshold) reasons.push(`${c.denied} permission denials`);
    if (c.unlabelled >= t.unlabelledProposal) reasons.push(`${c.unlabelled} unlabelled LLM outputs`);
    if (input.flagLiveAttempts && c.liveBlocked >= t.liveBlockedThreshold) reasons.push(`${c.liveBlocked} blocked live-action attempts`);
    return reasons.length ? [{ roleId: role, change: 'restrict', reason: reasons.join('; '), appeal: 'The role owner can ask a human reviewer to reject this recommendation.', decidedBy: 'a named human via the human console' }] : [];
  });
  let applied = null;
  if (input.apply) applied = ctx.live('live.permission_change', { count: recommendations.length });
  ctx.log('police_review', { recommendations: recommendations.length });
  return report(ctx, 'police', { counts: by, thresholds: t, recommendations, applied: applied ?? { performed: false, status: 'NOT_REQUESTED' }, automaticPermissionChange: false });
}

export async function example() { return {}; }
