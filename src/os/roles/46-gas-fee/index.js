// Role 46 — Gas Fee (P2, deterministic). Estimates fees from fixture history and returns a preview where
// ONLY fee fields may change. Any attempt to change destination, value, data or permissions is refused.
import { report } from '../_shared.js';

const FEE_FIELDS = ['maxFeePerGas', 'maxPriorityFeePerGas'];

export async function run(input, ctx) {
  const s = ctx.fixture('gasHistory').samples;
  const pct = (arr, q) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; };
  const base = pct(s.map((x) => x.baseFee), 0.9); const tip = pct(s.map((x) => x.priorityFee), 0.5);
  const est = { maxFeePerGas: base * 2 + tip, maxPriorityFeePerGas: tip, unit: s[0].unit };
  const change = input.change ?? {};
  const illegal = Object.keys(change).filter((k) => !FEE_FIELDS.includes(k));
  if (illegal.length) return report(ctx, 'fee', { refused: true, illegalFields: illegal, reason: 'Gas Fee may change fee fields only.' });
  const preview = input.preview ? { ...input.preview, ...Object.fromEntries(FEE_FIELDS.map((f) => [f, change[f] ?? est[f]])) } : null;
  return report(ctx, 'fee', { estimate: est, preview, unchangedFields: input.preview ? Object.keys(input.preview).filter((k) => !FEE_FIELDS.includes(k)) : [], simulated: true });
}

export async function example() { return { preview: { to: 'sim:processor-1', value: 0, data: '0x' } }; }
