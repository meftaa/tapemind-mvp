// Simulated ledger: SIM units in sim:* accounts. No keys, no real funds, no chain. Every record says so.
import { validateAmount } from './budget.js';
import { InvalidInput } from './errors.js';
import { clone } from './canon.js';

export const SIM_NOTE = 'SIMULATED — no real funds, no wallet, no chain, no signature.';
const ACCOUNT_RE = /^sim:[a-z0-9_-]{1,40}$/;

export function assertSimAccount(a) {
  if (typeof a !== 'string' || !ACCOUNT_RE.test(a)) throw new InvalidInput(`'${a}' is not a simulated account (expected sim:name); real addresses are never used`);
  return a;
}

export function createSimLedger({ accounts = {} } = {}) {
  const bal = new Map();
  for (const [a, v] of Object.entries(accounts)) { assertSimAccount(a); const r = validateAmount(v); if (!r.ok) throw new InvalidInput(r.reason); bal.set(a, v); }
  const hist = [];
  return {
    note: SIM_NOTE,
    balance(a) { assertSimAccount(a); return bal.get(a) ?? 0; },
    transfer({ from, to, amount, memo = '' }) {
      assertSimAccount(from); assertSimAccount(to);
      const v = validateAmount(amount);
      if (!v.ok) return { ok: false, simulated: true, code: v.code, reason: v.reason };
      if ((bal.get(from) ?? 0) < amount) return { ok: false, simulated: true, code: 'INSUFFICIENT_SIM_BALANCE', reason: `${from} has ${bal.get(from) ?? 0} SIM` };
      bal.set(from, (bal.get(from) ?? 0) - amount);
      bal.set(to, (bal.get(to) ?? 0) + amount);
      const rec = { seq: hist.length, from, to, amount, memo: String(memo).slice(0, 200), simulated: true, realFunds: false, note: SIM_NOTE };
      hist.push(rec);
      return { ok: true, simulated: true, record: clone(rec) };
    },
    history() { return clone(hist); },
    snapshot() { return Object.fromEntries([...bal.entries()].sort()); },
  };
}
