// Role 28 — Spy, i.e. Public-Research agent (P2, LLM-assisted -> deterministic, disabled until
// condition). Studies PUBLIC, LICENSED documents only. Private or unlicensed material is refused and
// never quoted. Fetching from the web is modelled and DISABLED.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  if (input.url) return propose(ctx, 'public-research', { refused: true, result: ctx.live('live.network', { kind: 'web fetch' }) }, { requires: [] });
  const docs = ctx.fixture('publicDocs').docs;
  const used = []; const refused = [];
  for (const d of docs) {
    if (d.access !== 'public' || !d.license || d.license === 'none') { refused.push({ id: d.id, reason: 'not public or no licence: not read, not quoted' }); continue; }
    if (input.topic && !`${d.title} ${d.text}`.toLowerCase().includes(String(input.topic).toLowerCase())) continue;
    used.push({ id: d.id, title: d.title, license: d.license, ref: d.ref, summary: d.text.slice(0, 160) });
  }
  return propose(ctx, 'public-research', { used, refused }, { basis: used.map((u) => u.ref), requires: ['human-review'] });
}

export async function example() { return { topic: 'NAND' }; }
