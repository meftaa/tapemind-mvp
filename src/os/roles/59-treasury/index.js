// Role 59 — BEM Treasury (P3, HUMAN-CONTROLLED, disabled until condition). A human M-of-N grant register
// in SIM units. Only named humans operate it (through the human console); a grant reaches
// APPROVED_IN_REGISTER after M distinct named approvers. There is no custody and no payout: a payout is
// modelled and DISABLED.
import { requireConsole } from '../../kernel/human.js';
import { hashOf } from '../../kernel/canon.js';

export async function run(input, ctx) {
  requireConsole(ctx.human);
  const by = ctx.operator; const action = input.action ?? 'status';
  const base = { format: 'tapemind-human-control/1', control: ctx.role.unitId, operator: by, authority: 'human', units: 'SIM', custody: 'none' };
  if (action === 'propose-grant') {
    const g = input.grant ?? {};
    if (!/^sim:[a-z0-9_-]{1,40}$/.test(g.to ?? '') || !Number.isSafeInteger(g.amount) || g.amount <= 0) throw new TypeError('grant needs a sim:* recipient and a positive whole SIM amount');
    const m = Math.max(2, Math.min(input.required ?? 2, 7));
    const id = `grant-${hashOf({ g, by, at: ctx.now() }).slice(2, 10)}`;
    ctx.state.set(id, { id, grant: { to: g.to, amount: g.amount, purpose: String(g.purpose ?? '').slice(0, 200) }, required: m, approvers: [by], status: 'PENDING' });
    return { ...base, action, grant: ctx.state.get(id) };
  }
  if (action === 'approve') {
    const g = ctx.state.get(input.id);
    if (!g) throw new TypeError(`no grant ${input.id}`);
    if (!g.approvers.includes(by)) g.approvers.push(by);
    if (g.approvers.length >= g.required) g.status = 'APPROVED_IN_REGISTER';
    ctx.state.set(g.id, g);
    return { ...base, action, grant: g, payout: 'NOT_PERFORMED' };
  }
  if (action === 'payout') return { ...base, action, result: ctx.live('live.payment', { id: input.id }), funds: ctx.live('live.funds', { id: input.id }) };
  return { ...base, action: 'status', grants: ctx.state.keys().map((k) => ctx.state.get(k)), simTreasuryBalance: ctx.sim.balance('sim:treasury') };
}

export async function example() { return { action: 'status' }; }
