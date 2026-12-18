// Role 22 — Collection Data (P1, deterministic). Collects offline fixture datasets with provenance
// (source, as-of time, collected-at on the simulated clock, dataset hash). Raw records are stored apart
// from summaries. Live sources are modelled and DISABLED.
import { report } from '../_shared.js';
import { hashOf } from '../../kernel/canon.js';
import { FIXTURE_NAMES } from '../../fixtures/data.js';

export async function run(input, ctx) {
  if (input.url) { const l = ctx.live('live.network', { url: '[not recorded]' }); return report(ctx, 'collection', { collected: [], liveSource: l, note: 'Only offline fixtures can be collected in this build.' }); }
  const names = input.datasets ?? ['chainState'];
  const collected = [];
  for (const n of names) {
    if (!FIXTURE_NAMES.includes(n)) { collected.push({ dataset: n, status: 'REJECTED_UNKNOWN_SOURCE' }); continue; }
    const raw = ctx.fixture(n);
    const rec = { dataset: n, status: 'COLLECTED', provenance: raw.provenance, collectedAt: ctx.now(), datasetHash: hashOf(raw), records: Object.values(raw).filter(Array.isArray).reduce((s, a) => s + a.length, 0) };
    ctx.state.set(`raw:${n}`, raw);
    ctx.state.set(`meta:${n}`, rec);
    ctx.log('collected', { dataset: n, datasetHash: rec.datasetHash });
    collected.push(rec);
  }
  return report(ctx, 'collection', { collected, rawStoredSeparately: true, summariesAreNotFacts: true });
}

export async function example() { return { datasets: ['chainState', 'prices'] }; }
