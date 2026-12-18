// Role 32 — Weather (P2, deterministic, disabled until condition). Fixture weather data with source,
// resolution, freshness and uncertainty. Sources that disagree beyond their uncertainty give UNKNOWN.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  if (input.live) return report(ctx, 'weather', { status: 'UNKNOWN', live: ctx.live('live.network', { kind: 'weather feed' }) });
  const loc = input.location ?? 'grid-cell-A';
  const rs = ctx.fixture('weather').readings.filter((r) => r.location === loc);
  if (!rs.length) return report(ctx, 'weather', { location: loc, status: 'UNKNOWN', reason: 'no readings' });
  const lo = Math.max(...rs.map((r) => r.rainfallMm - r.uncertaintyMm)); const hi = Math.min(...rs.map((r) => r.rainfallMm + r.uncertaintyMm));
  const agree = lo <= hi;
  return report(ctx, 'weather', { location: loc, status: agree ? 'OK' : 'UNKNOWN', rainfallMm: agree ? { low: lo, high: hi } : null, reason: agree ? 'sources agree within uncertainty' : 'sources disagree beyond their uncertainty', sources: rs.map((r) => ({ source: r.source, resolutionKm: r.resolutionKm, ts: r.ts })), synthetic: true });
}

export async function example() { return { location: 'grid-cell-B' }; }
