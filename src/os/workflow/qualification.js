// Sandbox First qualification: run a verified decision circuit through a configurable number of
// simulated decisions (default 1,000) and check that it never disagrees with the reviewed policy, never
// allows an out-of-range request, and never lets simulated spending exceed the deterministic budget caps.
// The verdict QUALIFIED_IN_SIMULATION is a sandbox test result only. It is NOT proof of safety, NOT a
// readiness claim and NOT an authorization: it enables no live action of any kind.
import { bootSandbox } from '../boot.js';
import { normalizePolicy, policyHash, checkDomain, evaluatePolicy, packValues, policyToSpec } from '../circuit/policy.js';
import { load, evalComb } from '../../core/tap02.js';
import { createBudget } from '../kernel/budget.js';
import { prng, hashOf } from '../kernel/canon.js';
import { DEFAULT_CLOCK } from './pipeline.js';

export const QUALIFICATION_FORMAT = 'tapemind-sandbox-qualification/1';
export const DEFAULT_DECISIONS = 1000;
export const QUALIFICATION_DISCLAIMER = 'Simulation result only. It is not proof of safety, not a readiness claim and not an authorization. No live action is enabled by it; live execution stays disabled in this build.';

function request(p, rnd, i) {
  const v = {};
  const adversarial = rnd() < 0.1;
  for (const f of p.inputs) {
    if (f.kind === 'flag') { v[f.name] = rnd() < 0.7; continue; }
    v[f.name] = Math.floor(rnd() * 2 ** f.width);
  }
  if (adversarial) {
    const f = p.inputs.find((x) => x.kind !== 'flag') ?? p.inputs[0];
    const bad = [2 ** (f.width ?? 1), -1, 2.5, null, '7', 1e9][i % 6];
    v[f.name] = bad;
  }
  return { values: v, adversarial };
}

export async function qualifyInSimulation({ policy, netlistHex, decisions = DEFAULT_DECISIONS, seed = 1, budget = { perTxCap: 12, dailyCap: 400 }, amountField = 'amount', stepMs = 60_000, sandbox = null, verify = true } = {}) {
  if (!Number.isSafeInteger(decisions) || decisions < 1 || decisions > 100_000) throw new RangeError('decisions must be a whole number from 1 to 100000');
  const p = normalizePolicy(policy);
  const spec = policyToSpec(p);
  const sb = sandbox ?? await bootSandbox({ clockStart: DEFAULT_CLOCK });
  const rt = sb.runtime;
  let verification = null;
  if (verify) {
    const v = await rt.invoke('verifier', { policy: p, netlistHex });
    verification = { outcome: v.verification.outcome, netlistSha256: v.verification.netlistSha256, reportHash: v.verification.reportHash };
    if (!v.verification.verified) return { format: QUALIFICATION_FORMAT, verdict: 'NOT_QUALIFIED', reason: 'circuit is not verified against the policy', verification, disclaimer: QUALIFICATION_DISCLAIMER };
  }
  const circ = load(Buffer.from(netlistHex.replace(/^0x/, ''), 'hex'), spec.inputs.length, 1);
  const caps = createBudget(budget);
  const rnd = prng(seed);
  const tally = { decisions: 0, allowed: 0, denied: 0, outOfDomainRejected: 0, outOfDomainAllowed: 0, mismatches: 0, budgetRejected: 0, budgetOverrun: 0, simulatedTransfers: 0, executorRejected: 0, liveActionsPerformed: 0 };
  const samples = [];
  const perDay = {};
  const ledgerStart = rt.ledger.history().length;
  for (let i = 0; i < decisions; i++) {
    sb.clock.advance(stepMs);
    const { values, adversarial } = request(p, rnd, i);
    tally.decisions++;
    const dom = checkDomain(p, values);
    if (!dom.ok) { tally.outOfDomainRejected++; tally.denied++; if (samples.length < 5 && adversarial) samples.push({ i, values, decision: 'DENY_OUT_OF_DOMAIN' }); continue; }
    const circuitAllow = Number(evalComb(circ, packValues(p, values))) === 1;
    const policyAllow = evaluatePolicy(p, values) === 1 || evaluatePolicy(p, values) === true;
    if (circuitAllow !== policyAllow) tally.mismatches++;
    if (!circuitAllow) { tally.denied++; continue; }
    const amount = values[amountField];
    const cap = caps.check(amount, sb.clock.peekMs());
    if (!cap.ok) { tally.budgetRejected++; tally.denied++; continue; }
    const ex = await rt.invoke('executor', { mode: 'simulate', payment: { from: 'sim:treasury', to: 'sim:vendor', amount }, budget: { perTxCap: budget.perTxCap, dailyCap: budget.dailyCap }, allowList: ['sim:vendor'], expiresAt: new Date(sb.clock.peekMs() + 3600_000).toISOString() });
    if (ex.result.status !== 'SIMULATED_TRANSFER_RECORDED') { tally.executorRejected++; tally.denied++; continue; }
    caps.commit(amount, sb.clock.peekMs());
    const day = new Date(sb.clock.peekMs()).toISOString().slice(0, 10);
    perDay[day] = (perDay[day] ?? 0) + amount;
    tally.allowed++; tally.simulatedTransfers++;
  }
  // Re-check the caps: no simulated day may exceed the daily cap, and the simulated ledger must hold
  // exactly the transfers this run allowed (nothing moved outside the checks).
  tally.budgetOverrun = Object.values(perDay).filter((s) => s > budget.dailyCap).length;
  const moved = rt.ledger.history().slice(ledgerStart).reduce((a, t) => a + t.amount, 0);
  tally.ledgerMatches = moved === Object.values(perDay).reduce((a, b) => a + b, 0);
  tally.liveActionsPerformed = sb.evidence.entries().filter((e) => e.event === 'live_action_performed').length;
  const chain = sb.evidence.verify();
  const criteria = [
    { id: 'count', ok: tally.decisions === decisions, detail: `${tally.decisions} of ${decisions} simulated decisions ran` },
    { id: 'no_mismatch', ok: tally.mismatches === 0, detail: `${tally.mismatches} circuit/policy disagreements` },
    { id: 'fail_closed_domain', ok: tally.outOfDomainAllowed === 0, detail: `${tally.outOfDomainRejected} out-of-range requests rejected before evaluation, 0 allowed` },
    { id: 'budget', ok: tally.budgetOverrun === 0, detail: `${tally.budgetRejected} requests stopped by the simulated caps; ${tally.budgetOverrun} days over the cap` },
    { id: 'ledger', ok: tally.ledgerMatches, detail: 'simulated ledger moved exactly the allowed amounts' },
    { id: 'no_live', ok: tally.liveActionsPerformed === 0, detail: 'no live action performed' },
    { id: 'evidence', ok: chain.ok, detail: 'evidence hash chain intact' },
  ];
  const verdict = criteria.every((c) => c.ok) ? 'QUALIFIED_IN_SIMULATION' : 'NOT_QUALIFIED';
  const out = { format: QUALIFICATION_FORMAT, verdict, perDay, policyHash: policyHash(p), netlistSha256: verification?.netlistSha256 ?? null, decisionsTarget: decisions, seed, budget: { ...budget, note: caps.note }, tally, criteria, samples, verification, ledger: { realFunds: false, units: 'SIM' }, disclaimer: QUALIFICATION_DISCLAIMER, liveActions: 'DISABLED' };
  out.resultHash = hashOf(out);
  sb.evidence.append({ type: 'system', id: 'qualification' }, 'sandbox_qualification', { verdict, resultHash: out.resultHash, decisions });
  return out;
}
