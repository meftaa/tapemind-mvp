// Role 51 — Lawyer (P2, LLM-assisted -> deterministic rule flags, human legal review required). Flags
// possible legal or compliance questions from a synthetic rule fixture. NOT legal advice; every flag
// says to ask qualified counsel.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const fx = ctx.fixture('legalRules');
  const features = new Set(input.features ?? []);
  const flags = fx.rules.filter((r) => features.has(r.trigger)).map((r) => ({ id: r.id, topic: r.topic, flag: r.flag }));
  return propose(ctx, 'legal-flags', { flags, notLegalAdvice: true, nextStep: 'Ask qualified counsel in the relevant jurisdiction.', fixtureNote: fx.note }, { requires: ['qualified-human-legal-review'] });
}

export async function example() { return { features: ['holds-user-funds', 'promises-returns'] }; }
