// Role 36 — Teacher (P2, LLM-assisted -> deterministic, human control). Turns reviewed, sourced lessons
// into training material (question/answer cards). Lessons without a source or not marked reviewed are
// rejected. Material is a proposal for human review.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const lessons = (input.lessons ?? []).slice(0, 50);
  const accepted = []; const rejected = [];
  for (const l of lessons) {
    if (!l.source || l.reviewed !== true) { rejected.push({ lesson: String(l.text ?? '').slice(0, 120), reason: !l.source ? 'no source' : 'not reviewed by a human' }); continue; }
    accepted.push({ q: `What did we learn from ${l.source}?`, a: String(l.text).slice(0, 400), source: l.source });
  }
  return propose(ctx, 'training-material', { cards: accepted, rejected }, { requires: ['human-review'] });
}

export async function example() { return { lessons: [{ text: 'Reject amounts above 15 before evaluation.', source: 'arena adversarial run', reviewed: true }, { text: 'Bigger is always better', reviewed: false }] }; }
