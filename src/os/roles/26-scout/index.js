// Role 26 — Scout (P2, LLM-assisted -> deterministic, human control). Bounded risk/context report on one
// subject. Every observation cites a fixture source; guesses are labelled as such and kept apart.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const subject = String(input.subject ?? 'sim:processor-2');
  const chain = ctx.fixture('chainState');
  const observations = []; const guesses = [];
  const p = chain.processors.find((x) => x.address === subject);
  if (p) {
    if (p.implementationHash !== p.pinnedImplementationHash) observations.push({ text: 'Implementation differs from the pinned implementation.', cite: 'fixture:chainState.processors' });
    if (!p.sealed) observations.push({ text: 'Processor is not sealed.', cite: 'fixture:chainState.processors' });
    if (observations.length) guesses.push({ text: 'Possible upgrade in progress; cause unknown and not inferred as fact.', label: 'GUESS' });
  }
  for (const e of ctx.fixture('ecosystemEvents').events.filter((e) => e.subject === subject)) observations.push({ text: `${e.kind} event`, cite: `fixture:ecosystemEvents#${e.id}` });
  return propose(ctx, 'risk-context', { subject, observations, guesses, bounded: true }, { basis: observations.map((o) => o.cite), requires: ['human-review'] });
}

export async function example() { return { subject: 'sim:processor-2' }; }
