// Deterministic budget caps for SIMULATION. They constrain simulated spending in the sandbox only; they
// are not connected to any wallet and enforce nothing on-chain. A real cap would have to be enforced by
// a smart account or contract (TapeMind does not have one).
import { dayKey } from './clock.js';

export const BUDGET_NOTE = 'Simulated budget cap: enforced in the TapeMind sandbox only. Not connected to a wallet; not an on-chain limit.';

export function validateAmount(v, { max = 1_000_000_000, name = 'amount' } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return { ok: false, code: 'NOT_A_NUMBER', reason: `${name} must be a finite number` };
  if (!Number.isSafeInteger(v)) return { ok: false, code: 'NOT_INTEGER', reason: `${name} must be a whole number of SIM units` };
  if (v < 0) return { ok: false, code: 'NEGATIVE', reason: `${name} must not be negative` };
  if (v > max) return { ok: false, code: 'OUT_OF_RANGE', reason: `${name} ${v} is above the supported maximum ${max}` };
  return { ok: true };
}

export function createBudget({ perTxCap, dailyCap, maxAmount = 1_000_000_000, unit = 'SIM' }) {
  for (const [n, v] of [['perTxCap', perTxCap], ['dailyCap', dailyCap]]) {
    const r = validateAmount(v, { max: maxAmount, name: n });
    if (!r.ok) throw new RangeError(`invalid budget: ${r.reason}`);
  }
  if (perTxCap > dailyCap) throw new RangeError('invalid budget: perTxCap above dailyCap');
  const spent = new Map();
  const b = {
    unit, perTxCap, dailyCap, note: BUDGET_NOTE,
    spentOn(ms) { return spent.get(dayKey(ms)) ?? 0; },
    check(amount, ms) {
      const v = validateAmount(amount, { max: maxAmount });
      if (!v.ok) return v;
      if (amount > perTxCap) return { ok: false, code: 'OVER_PER_TX', reason: `${amount} ${unit} is above the per-transaction cap ${perTxCap}` };
      const day = b.spentOn(ms);
      if (day + amount > dailyCap) return { ok: false, code: 'OVER_DAILY', reason: `${day} + ${amount} ${unit} would exceed the daily cap ${dailyCap}` };
      return { ok: true, code: 'WITHIN_CAP', reason: `within caps (${day + amount}/${dailyCap} today)` };
    },
    commit(amount, ms) {
      const r = b.check(amount, ms);
      if (!r.ok) return r;
      spent.set(dayKey(ms), b.spentOn(ms) + amount);
      return r;
    },
  };
  return b;
}
