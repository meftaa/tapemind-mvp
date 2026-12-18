// Agent Economy (unnumbered "Later" phase, sandbox only): SIM-credit trading between role accounts,
// rewards for evidence-backed work and penalties for recorded violations. Every amount is SIM units on
// the simulated ledger (sim:* accounts). No real funds, wallet, token or payout exists.
import { createSimLedger, assertSimAccount } from '../kernel/simledger.js';
import { validateAmount } from '../kernel/budget.js';
import { clone } from '../kernel/canon.js';

export const ECONOMY_NOTE = 'SIMULATED agent economy: SIM credits only. No real funds, no wallet, no token, no payout.';
export const acct = (roleKey) => `sim:agent-${String(roleKey).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 30)}`;

export function createEconomy({ roles, evidence, pool = 10_000, rewardPerVerified = 5, penaltyPerViolation = 3, maxPerEvent = 50 }) {
  const accounts = { 'sim:economy-pool': pool };
  for (const r of roles) accounts[acct(r)] = 0;
  const ledger = createSimLedger({ accounts });
  const seen = new Set();
  const events = [];
  const total = () => Object.values(ledger.snapshot()).reduce((a, b) => a + b, 0);
  const startTotal = total();
  const rec = (type, data) => { events.push({ type, ...clone(data) }); evidence?.append({ type: 'system', id: 'economy' }, `economy_${type}`, data); };
  return {
    note: ECONOMY_NOTE,
    ledger,
    trade({ from, to, amount, item }) {
      const f = acct(from); const t = acct(to);
      assertSimAccount(f); assertSimAccount(t);
      const v = validateAmount(amount, { max: maxPerEvent });
      if (!v.ok) return { ok: false, reason: v.reason };
      const r = ledger.transfer({ from: f, to: t, amount, memo: `trade: ${String(item ?? '').slice(0, 80)}` });
      rec('trade', { from, to, amount, ok: r.ok });
      return r.ok ? { ok: true, simulated: true } : { ok: false, reason: r.reason };
    },
    /** Rewards and penalties come only from recorded evidence entries, each used once. */
    settleFromEvidence(entries) {
      const out = { rewards: 0, penalties: 0, skipped: 0 };
      for (const e of entries) {
        if (seen.has(e.hash)) { out.skipped++; continue; }
        const role = e.data?.role ?? e.actor?.id?.split('.').pop();
        if (e.event === 'role:verification' && e.data?.outcome === 'VERIFIED_AGAINST_SPEC') {
          const key = e.actor.id.split('.').pop();
          const r = ledger.transfer({ from: 'sim:economy-pool', to: acct(key), amount: rewardPerVerified, memo: `reward for evidence ${e.hash.slice(0, 12)}` });
          if (r.ok) { out.rewards++; rec('reward', { role: key, amount: rewardPerVerified, evidence: e.hash }); }
        } else if (e.event === 'permission_denied' && role && accounts[acct(role)] !== undefined) {
          const bal = ledger.balance(acct(role));
          const amt = Math.min(penaltyPerViolation, bal);
          if (amt > 0) ledger.transfer({ from: acct(role), to: 'sim:economy-pool', amount: amt, memo: `penalty for evidence ${e.hash.slice(0, 12)}` });
          out.penalties++; rec('penalty', { role, amount: amt, evidence: e.hash });
        }
        seen.add(e.hash);
      }
      return out;
    },
    payout({ to }) { return Object.freeze({ performed: false, status: 'DISABLED', reason: `No payout to '${to}': SIM credits are not money and cannot leave the sandbox.` }); },
    balances: () => ledger.snapshot(),
    conserved: () => total() === startTotal,
    events: () => clone(events),
  };
}
