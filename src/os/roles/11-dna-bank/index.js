// Role 11 — DNA Bank (P2, deterministic, sandbox). Stores reusable netlist patterns with provenance,
// lineage and licence. Reuse never transfers correctness: retrieved DNA is untrusted and must be
// re-verified in its new context. Records without a licence or provenance are refused.
import { dnaRecord } from '../../circuit/genetics.js';
import { report, fromHex, exampleCandidate } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.netlist');
  const action = input.action ?? 'list';
  if (action === 'store') {
    if (!input.license || !input.provenance) return report(ctx, 'dna-bank', { stored: false, reason: 'refused: DNA needs a licence and provenance' });
    const rec = dnaRecord({ bytes: fromHex(input.netlistHex), nIn: input.nIn, nOut: input.nOut ?? 1, specHash: input.specHash ?? null, parents: input.parents ?? [], origin: input.origin ?? {}, license: input.license, provenance: input.provenance });
    ctx.state.set(`dna:${rec.dnaId}`, { ...rec, storedAt: ctx.now() });
    ctx.log('dna_stored', { dnaId: rec.dnaId, netlistSha256: rec.netlistSha256 });
    return report(ctx, 'dna-bank', { stored: true, record: rec });
  }
  if (action === 'lineage') {
    const all = ctx.state.keys().filter((k) => k.startsWith('dna:')).map((k) => ctx.state.get(k));
    const start = all.find((r) => r.dnaId === input.dnaId);
    const chain = [];
    const walk = (r, d) => { if (!r || d > 32) return; chain.push({ dnaId: r.dnaId, netlistSha256: r.netlistSha256, parents: r.parents }); for (const ps of r.parents) walk(all.find((x) => x.netlistSha256 === ps), d + 1); };
    walk(start, 0);
    return report(ctx, 'dna-bank', { lineage: chain });
  }
  const list = ctx.state.keys().filter((k) => k.startsWith('dna:')).map((k) => { const r = ctx.state.get(k); return { dnaId: r.dnaId, netlistSha256: r.netlistSha256, nandCount: r.nandCount, license: r.license, trusted: false }; });
  return report(ctx, 'dna-bank', { records: list, note: 'Reuse never transfers correctness; re-verify in the new context.' });
}

export async function example() { const c = exampleCandidate(); return { action: 'store', netlistHex: c.netlistHex, nIn: 8, license: 'project-internal', provenance: 'example' }; }
