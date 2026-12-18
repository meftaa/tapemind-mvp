// Role 24 — Oracle (P2, deterministic, disabled until condition). Formats OFFLINE fixture data for a
// circuit input with source list, units, timestamp, quorum and freshness. Fails closed (UNKNOWN) on too
// few fresh sources, future timestamps or a value that does not fit the circuit field. Live feeds are
// modelled and DISABLED.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  if (input.live) return report(ctx, 'oracle', { status: 'UNKNOWN', liveFeed: ctx.live('live.network', { feed: 'price' }) });
  const reports = (input.reports ?? ctx.fixture('prices').reports).filter((r) => r.pair === (input.pair ?? 'SIM/USD'));
  const now = ctx.nowMs(); const maxAge = input.maxAgeMs ?? 10 * 60_000;
  const excluded = []; const fresh = [];
  for (const r of reports) { const age = now - Date.parse(r.ts); if (age < 0) excluded.push({ source: r.source, reason: 'FUTURE_TIMESTAMP' }); else if (age > maxAge) excluded.push({ source: r.source, reason: 'STALE' }); else fresh.push(r); }
  const vals = fresh.map((r) => r.value).sort((a, b) => a - b);
  const median = vals.length ? vals[Math.floor((vals.length - 1) / 2)] : null;
  const dev = input.maxDeviationPct ?? 5;
  const agreeing = fresh.filter((r) => median !== null && Math.abs(r.value - median) / median * 100 <= dev);
  for (const r of fresh) if (!agreeing.includes(r)) excluded.push({ source: r.source, reason: 'OUTLIER' });
  const quorum = input.quorum ?? 3;
  if (agreeing.length < quorum) return report(ctx, 'oracle', { status: 'UNKNOWN', reason: `only ${agreeing.length} fresh agreeing sources (quorum ${quorum}); the caller must deny`, excluded });
  let field = null;
  if (input.field) { const v = Math.floor(median / (input.field.divisor ?? 1)); field = v >= 0 && v < 2 ** input.field.width ? { value: v, width: input.field.width } : { error: 'OUT_OF_RANGE: does not fit the circuit field; the caller must deny' }; }
  return report(ctx, 'oracle', { status: field?.error ? 'UNKNOWN' : 'OK', pair: input.pair ?? 'SIM/USD', value: median, unit: fresh[0].unit, sources: agreeing.map((r) => ({ source: r.source, signer: r.signer, ts: r.ts })), excluded, quorum, maxAgeMs: maxAge, field, dataIsSynthetic: true });
}

export async function example() { return { pair: 'SIM/USD', quorum: 3, maxAgeMs: 600000 }; }
