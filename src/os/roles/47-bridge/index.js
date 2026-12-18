// Role 47 — Bridge (P3, deterministic, human control, disabled until condition). Simulated cross-chain
// state machine on the SIMULATED ledger: lock on source, wait for finality, then mint on the destination
// side, or refund if finality is not reached. Real bridging is modelled and DISABLED.
import { report, SIM_LABEL } from '../_shared.js';

export const STATES = Object.freeze(['INITIATED', 'LOCKED_ON_SOURCE', 'WAITING_FINALITY', 'RELEASED_ON_DESTINATION', 'REFUNDED']);
export const RISKS = Object.freeze(['Bridges are a common target for exploits.', 'Finality can be reorganised on some chains.', 'Wrapped assets depend on the bridge operator.']);

export async function run(input, ctx) {
  ctx.require('sim.chain');
  if (input.live) return report(ctx, 'bridge', { result: ctx.live('live.bridge', {}), risks: RISKS });
  const { from = 'sim:user', amount = 5, confirmations = 0, required = 12 } = input;
  const trail = ['INITIATED'];
  const lock = ctx.sim.transfer({ from, to: 'sim:bridge-escrow', amount, memo: 'bridge lock (simulated)' });
  if (!lock.ok) return report(ctx, 'bridge', { states: trail, status: 'FAILED', reason: lock.reason, label: SIM_LABEL });
  trail.push('LOCKED_ON_SOURCE', 'WAITING_FINALITY');
  let out;
  if (confirmations >= required) { out = ctx.sim.transfer({ from: 'sim:bridge-escrow', to: input.to ?? 'sim:dest-user', amount, memo: 'bridge release (simulated)' }); trail.push('RELEASED_ON_DESTINATION'); }
  else { out = ctx.sim.transfer({ from: 'sim:bridge-escrow', to: from, amount, memo: 'bridge refund (simulated)' }); trail.push('REFUNDED'); }
  return report(ctx, 'bridge', { states: trail, finality: { confirmations, required }, records: [lock.record, out.record], risks: RISKS, label: SIM_LABEL, realFunds: false });
}

export async function example() { return { from: 'sim:treasury', amount: 5, confirmations: 12 }; }
