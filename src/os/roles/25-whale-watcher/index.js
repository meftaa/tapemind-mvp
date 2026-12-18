// Role 25 — Whale Watcher (P2, deterministic, human control). Alerts on large movements in fixture
// transfers. Alerts only: never a trade instruction.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  const th = input.threshold ?? 100_000;
  const alerts = ctx.fixture('whaleTransfers').transfers.filter((t) => t.amount >= th).map((t) => ({ tx: t.tx, amount: t.amount, from: t.from, to: t.to, ts: t.ts, destinationKind: /exchange/.test(t.to) ? 'exchange' : /bridge/.test(t.to) ? 'bridge' : 'account', note: 'Observation only. Not a trade instruction.' }));
  return report(ctx, 'whale-alerts', { threshold: th, alerts, tradeInstructions: [] });
}

export async function example() { return { threshold: 500000 }; }
