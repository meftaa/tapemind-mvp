// Role 45 — Executor (P2, deterministic, human control, DISABLED for live use). Shadow, simulation and
// simulated-canary execution only, on the SIMULATED ledger (SIM units in sim:* accounts). Checks: amount
// validation, budget caps, recipient allow-list, expiry, emergency stop, and for canary a genuine named
// human approval of the exact payment. A live transaction is modelled and always DISABLED. No keys exist.
import { createBudget } from '../../kernel/budget.js';
import { report, SIM_LABEL } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const inp = input && typeof input === 'object' ? input : {};
  const mode = inp.mode ?? 'shadow';
  const pay = inp.payment && typeof inp.payment === 'object' ? inp.payment : {};
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: Boolean(ok), detail });
  if (mode === 'live') { const l = ctx.live('live.tx', { requested: 'live payment' }); ctx.live('live.sign', {}); return report(ctx, 'execution', { mode, executed: false, result: l, label: SIM_LABEL }); }
  if (!['shadow', 'simulate', 'canary'].includes(mode)) throw new TypeError('mode must be shadow, simulate or canary');
  let budget = null;
  try { budget = createBudget(inp.budget ?? { perTxCap: 10, dailyCap: 30 }); } catch (e) { add('budget_config', false, e.message); }
  if (budget) { const b = budget.check(pay.amount, ctx.nowMs()); add('budget', b.ok, `${b.code ?? 'INVALID'}: ${b.reason}`); }
  add('allow_list', typeof pay.to === 'string' && pay.to.length > 0 && Array.isArray(inp.allowList) && inp.allowList.includes(pay.to), `recipient ${pay.to} must be on the allow-list`);
  const exp = Date.parse(inp.expiresAt ?? '');
  add('expiry', Number.isFinite(exp) && exp > ctx.nowMs(), 'permission must have a future expiry');
  add('not_stopped', !ctx.stopState().stopped, 'emergency stop must not be active');
  if (mode === 'canary') { const a = ctx.approvalOk(inp.approval, { scope: 'canary', subject: { payment: pay, budget: inp.budget } }); add('human_canary_approval', a.ok, a.reason); }
  const ok = checks.every((c) => c.ok);
  let result = { performed: false, status: ok ? 'WOULD_EXECUTE_IN_SHADOW' : 'REJECTED_FAIL_CLOSED' };
  if (ok && mode !== 'shadow') {
    const t = ctx.sim.transfer({ from: pay.from, to: pay.to, amount: pay.amount, memo: `${mode} by ${ctx.role.unitId}` });
    result = t.ok ? { performed: true, simulated: true, status: 'SIMULATED_TRANSFER_RECORDED', record: t.record } : { performed: false, simulated: true, status: t.code, reason: t.reason };
    if (t.ok && budget) budget.commit(pay.amount, ctx.nowMs());
  }
  ctx.log('execution', { mode, ok, status: result.status });
  return report(ctx, 'execution', { mode, payment: pay, checks, result, realFunds: false, live: 'DISABLED', label: SIM_LABEL });
}

export async function example() { return { mode: 'shadow', payment: { from: 'sim:treasury', to: 'sim:vendor', amount: 5 }, budget: { perTxCap: 10, dailyCap: 30 }, allowList: ['sim:vendor'], expiresAt: '2026-01-02T00:00:00.000Z' }; }
