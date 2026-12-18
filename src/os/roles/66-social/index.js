// Role 66 — Social (P2, LLM-assisted -> deterministic, human control). Drafts a community update from
// the evidence log, citing entries. Posting is modelled and DISABLED; even an approved draft is not
// posted by this build.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  if (input.post) return propose(ctx, 'social-draft', { posted: false, result: ctx.live('live.publish', { kind: 'social post' }) }, { requires: [] });
  const ev = ctx.evidenceView().filter((e) => /verification|guardian_decision|arena/.test(e.event)).slice(-3);
  const text = [String(input.headline ?? 'Sandbox update').slice(0, 100), ...ev.map((e) => `• ${e.event.replace('role:', '')} (evidence #${e.seq})`), 'Local simulation only; nothing was deployed or taped out.'].join('\n');
  return propose(ctx, 'social-draft', { text, citations: ev.map((e) => e.seq), posted: false, needsApprovalScope: 'social-post-draft' }, { requires: ['named-human-approval'] });
}

export async function example() { return { headline: 'Arena run finished' }; }
