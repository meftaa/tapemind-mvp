// Role 63 — Sniper (P3, deterministic, human control, DISABLED: no autonomous trading). A simulated
// order-book execution model: given a book and an order, it reports fills, average price and slippage.
// Placing a real order is modelled and DISABLED.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('sim.market'); ctx.require('compute.simulate');
  if (input.live || input.autonomous) return report(ctx, 'execution-model', { result: ctx.live('live.trade', {}), traded: false });
  const book = input.book ?? { asks: [[100, 5], [101, 5], [105, 10]], bids: [[99, 5], [98, 10]] };
  const o = input.order ?? { side: 'buy', qty: 8, limit: 102 };
  const levels = o.side === 'buy' ? [...book.asks].sort((a, b) => a[0] - b[0]) : [...book.bids].sort((a, b) => b[0] - a[0]);
  let left = o.qty; let cost = 0; const fills = [];
  for (const [px, q] of levels) { if (left <= 0) break; if (o.side === 'buy' ? px > o.limit : px < o.limit) break; const f = Math.min(left, q); fills.push({ price: px, qty: f }); cost += f * px; left -= f; }
  const filled = o.qty - left; const avg = filled ? cost / filled : null;
  return report(ctx, 'execution-model', { simulated: true, order: o, fills, filled, unfilled: left, avgPrice: avg && +avg.toFixed(4), slippageVsBest: avg && +(avg - levels[0][0]).toFixed(4), autonomousTrading: 'DISABLED' });
}

export async function example() { return {}; }
