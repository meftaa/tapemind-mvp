// Role 7 — Audit Trail (P0, deterministic). Appends evidence records, checks the hash chain and builds a
// verifiable LOCAL export. Publication and on-chain recording are modelled and always DISABLED.
import { verifyChain, PUBLICATION_NOTE, EXPORT_FORMAT } from '../../kernel/evidence.js';
import { hashOf } from '../../kernel/canon.js';
import { report } from '../_shared.js';

export async function run(input, ctx) {
  const action = input.action ?? 'verify';
  if (action === 'append') {
    ctx.require('write.evidence');
    if (typeof input.event !== 'string' || !/^[a-z][a-z0-9_-]{0,40}$/.test(input.event)) throw new TypeError('event must be a short lower-case name');
    const e = ctx.log(`record:${input.event}`, input.data ?? {});
    return report(ctx, 'audit-append', { seq: e.seq, hash: e.hash });
  }
  if (action === 'verify') return report(ctx, 'audit-verify', { chain: ctx.evidenceVerify() });
  if (action === 'export') {
    const entries = ctx.evidenceView();
    const bundle = { format: EXPORT_FORMAT, publication: PUBLICATION_NOTE, preparedBy: ctx.role.unitId, note: String(input.note ?? ''), count: entries.length, head: entries.at(-1)?.hash ?? null, chain: verifyChain(entries), entries };
    bundle.bundleSha256 = hashOf(bundle);
    return report(ctx, 'audit-export', { bundle, published: false, onChain: false });
  }
  if (action === 'publish' || action === 'record-onchain') {
    const l = ctx.live(action === 'publish' ? 'live.publish' : 'live.onchain_record', { requested: action });
    return report(ctx, 'audit-publication', { result: l, published: false, onChain: false, note: PUBLICATION_NOTE });
  }
  throw new TypeError(`unknown action '${action}' (append, verify, export, publish, record-onchain)`);
}

export async function example() { return { action: 'verify' }; }
