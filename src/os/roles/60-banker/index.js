// Role 60 — Banker (P3, HUMAN-CONTROLLED, disabled until condition). A calculator a named human uses to
// model a savings or loan schedule. It lends nothing; lending is modelled and DISABLED.
import { requireConsole } from '../../kernel/human.js';

export async function run(input, ctx) {
  requireConsole(ctx.human);
  ctx.require('compute.simulate');
  const base = { format: 'tapemind-human-control/1', control: ctx.role.unitId, operator: ctx.operator, authority: 'human', model: true };
  if (input.lend) return { ...base, result: ctx.live('live.funds', { kind: 'loan' }), lent: false };
  const { principal, ratePct, months } = input;
  if (!(principal > 0) || !(ratePct >= 0 && ratePct <= 100) || !(Number.isInteger(months) && months > 0 && months <= 600)) throw new TypeError('principal > 0, ratePct 0..100 and months 1..600 are required');
  const r = ratePct / 100 / 12;
  const pay = r === 0 ? principal / months : principal * r / (1 - (1 + r) ** -months);
  let bal = principal; const rows = [];
  for (let m = 1; m <= months; m++) { const interest = bal * r; bal = bal + interest - pay; if (m <= 12 || m === months) rows.push({ month: m, payment: +pay.toFixed(2), interest: +interest.toFixed(2), balance: +Math.max(0, bal).toFixed(2) }); }
  return { ...base, payment: +pay.toFixed(2), totalPaid: +(pay * months).toFixed(2), schedule: rows, note: 'Model only: not an offer, not advice, no funds move.' };
}

export async function example() { return { principal: 1000, ratePct: 6, months: 12 }; }
