// Role 70 — Emotion (P3, LLM-assisted -> deterministic, human control, disabled until condition). An
// uncertain sentiment index from a fixture. It is never a decision input: a request to use it for a
// decision is refused.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  if (input.useForDecision) return propose(ctx, 'sentiment', { refused: true, reason: 'Sentiment is never a decision input.' }, { requires: [] });
  const days = ctx.fixture('sentiment').days;
  const series = days.map((d) => ({ day: d.day, index: +((d.positive - d.negative) / d.sample).toFixed(3), margin: +(1.96 * Math.sqrt(0.25 / d.sample)).toFixed(3) }));
  return propose(ctx, 'sentiment', { series, decisionInput: false, caution: 'Small synthetic samples; wide uncertainty.' }, { confidence: 'low', requires: ['human-review'] });
}

export async function example() { return {}; }
