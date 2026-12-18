// Role 64 — Tank (P3, HUMAN-CONTROLLED, disabled until condition; flagged in the catalog as ambiguous).
// Kept as a distinct unit with the most conservative meaning: a risk-reserve SIMULATION that refuses to
// run until a named human defines its objective, liabilities and target ratio. Moving funds is DISABLED.
import { requireConsole } from '../../kernel/human.js';

export async function run(input, ctx) {
  requireConsole(ctx.human);
  const base = { format: 'tapemind-human-control/1', control: ctx.role.unitId, operator: ctx.operator, authority: 'human', simulated: true };
  const o = input.objective;
  if (!o || typeof o.description !== 'string' || !(o.targetRatio > 0) || !(o.liabilities >= 0)) return { ...base, ran: false, reason: 'Tank needs a human-defined objective: description, liabilities (SIM) and targetRatio.' };
  if (input.move) return { ...base, ran: false, result: ctx.live('live.funds', { kind: 'reserve move' }) };
  const reserve = ctx.sim.balance(o.reserveAccount ?? 'sim:pool');
  const ratio = o.liabilities === 0 ? null : reserve / o.liabilities;
  return { ...base, ran: true, objective: o.description.slice(0, 200), reserveSim: reserve, liabilitiesSim: o.liabilities, coverageRatio: ratio && +ratio.toFixed(4), meetsTarget: ratio === null ? true : ratio >= o.targetRatio };
}

export async function example() { return { objective: { description: 'cover simulated refunds', liabilities: 4000, targetRatio: 1 } }; }
