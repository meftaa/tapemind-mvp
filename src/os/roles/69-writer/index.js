// Role 69 — Writer (P1, LLM-assisted -> deterministic template). Drafts a changelog or doc section from
// verified inputs and the evidence log, keeping every limitation. Over-claiming words are flagged.
// Draft only: a human reviews it, and publication is disabled.
import { propose } from '../_shared.js';

export const OVERCLAIM = /\b(guaranteed?|proven safe|100% safe|risk-free|cannot fail|fully secure|audited)\b/i;

export async function run(input, ctx) {
  const facts = (input.facts ?? []).map(String).slice(0, 30);
  const evidence = ctx.evidenceView().filter((e) => e.event === 'role:verification' || e.event === 'role:guardian_decision').slice(-5);
  const flagged = facts.filter((f) => OVERCLAIM.test(f));
  const lines = [`# ${String(input.title ?? 'Changelog draft').slice(0, 80)}`, '', 'DRAFT — needs human review. Not published.', '', ...facts.filter((f) => !OVERCLAIM.test(f)).map((f) => `- ${f}`)];
  if (evidence.length) lines.push('', 'Evidence references:', ...evidence.map((e) => `- ${e.event.replace('role:', '')} #${e.seq} (${e.hash.slice(0, 18)}…)`));
  lines.push('', 'Limitations: local simulation only; nothing was taped out, deployed, signed, transacted or published. A local check does not prove the spec is right, the data is true or any wallet is safe.');
  return propose(ctx, 'document-draft', { markdown: lines.join('\n'), overclaimsRemoved: flagged, published: false }, { basis: ['caller facts', 'evidence log'], requires: ['human-review'] });
}

export async function example() { return { title: 'Sandbox run', facts: ['Spending cap candidate passed the exhaustive local check.'] }; }
