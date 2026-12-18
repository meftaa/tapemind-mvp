// Role 23 — Memory (P1, deterministic). Stores and retrieves earlier decisions and approved policies
// with source, date, version and confidence. Retrieval marks STALE records; a record without a source
// is refused. Memory is context, never authority.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  const action = input.action ?? 'retrieve';
  if (action === 'store') {
    const r = input.record ?? {};
    if (typeof r.key !== 'string' || !r.key) throw new TypeError('record.key is required');
    if (typeof r.source !== 'string' || !r.source) return report(ctx, 'memory', { stored: false, reason: 'refused: a memory record needs a source' });
    const rec = { key: r.key, value: r.value ?? null, source: r.source, version: r.version ?? 1, confidence: ['low', 'medium', 'high'].includes(r.confidence) ? r.confidence : 'low', storedAt: ctx.now(), validUntil: r.validUntil ?? null };
    ctx.state.set(`m:${r.key}`, rec);
    ctx.log('memory_store', { key: r.key, source: r.source, version: rec.version });
    return report(ctx, 'memory', { stored: true, record: rec });
  }
  const keys = ctx.state.keys().filter((k) => k.startsWith('m:') && k.slice(2).includes(input.query ?? ''));
  const maxAge = input.maxAgeMs ?? 7 * 24 * 3600_000;
  const results = keys.map((k) => ctx.state.get(k)).map((r) => {
    const stale = (r.validUntil && Date.parse(r.validUntil) <= ctx.nowMs()) || ctx.nowMs() - Date.parse(r.storedAt) > maxAge;
    return { ...r, freshness: stale ? 'STALE' : 'CURRENT' };
  });
  return report(ctx, 'memory', { query: input.query ?? '', results, note: 'Memory is context, not authority. Re-check anything stale at its source.' });
}

export async function example() { return { action: 'store', record: { key: 'policy:spend-cap', value: { cap: 8 }, source: 'example', confidence: 'high' } }; }
