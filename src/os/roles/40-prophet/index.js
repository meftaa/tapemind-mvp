// Role 40 — Prophet (P3, LLM-assisted -> deterministic forecaster, human control). Forecasts from
// fixture history with an explicit uncertainty range. A forecast is never a fact and never an
// authorization.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const series = input.series ?? ctx.fixture('gasHistory').samples.map((s) => s.baseFee);
  const n = series.length;
  if (n < 3) return propose(ctx, 'forecast', { forecast: null, reason: 'need at least 3 points' }, { requires: ['human-review'] });
  const mean = series.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(series.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1));
  const r = (x) => Math.round(x * 100) / 100;
  return propose(ctx, 'forecast', { horizon: input.horizon ?? 1, pointEstimate: r(mean), range95: [r(mean - 1.96 * sd), r(mean + 1.96 * sd)], method: 'sample mean ± 1.96 sd of fixture history', isFact: false, mayAuthorize: false }, { confidence: 'low', requires: ['human-review'] });
}

export async function example() { return {}; }
