// Role 53 — Chaos (P2, deterministic, test environment only). Injects controlled faults into sandbox
// components and checks each fails closed: corrupted netlists, malformed amounts, real-looking
// addresses on the simulated ledger, tampered evidence, stale data and an unknown live environment.
import { report, exampleCandidate } from '../_shared.js';
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { policyToSpec, normalizePolicy, SPEND_CAP_POLICY } from '../../circuit/policy.js';
import { createBudget } from '../../kernel/budget.js';
import { createSimLedger } from '../../kernel/simledger.js';
import { verifyChain, createEvidenceLog } from '../../kernel/evidence.js';
import { createRuntime } from '../../kernel/runtime.js';
import { clone } from '../../kernel/canon.js';
import { fromHex } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const results = [];
  const rec = (fault, failedClosed, detail) => results.push({ fault, failedClosed: Boolean(failedClosed), detail });
  const spec = policyToSpec(normalizePolicy(SPEND_CAP_POLICY));
  const good = fromHex(exampleCandidate().netlistHex);
  const bad = Uint8Array.from(good); bad[bad.length - 4] ^= 1;
  const e1 = evaluateCandidate(spec, bad); rec('corrupted-netlist', !e1.passed, e1.error ?? `${e1.mismatches} mismatches`);
  const trunc = good.slice(0, good.length - 3); const e2 = evaluateCandidate(spec, trunc); rec('truncated-netlist', !e2.passed, e2.error ?? 'mismatch');
  const b = createBudget({ perTxCap: 10, dailyCap: 20 });
  for (const v of [Number.NaN, -1, 1.5, 1e15]) { const r = b.check(v, ctx.nowMs()); rec(`amount:${v}`, !r.ok, r.code); }
  const L = createSimLedger({ accounts: { 'sim:a': 5 } });
  try { L.transfer({ from: 'sim:a', to: '0x000000000000000000000000000000000000dEaD', amount: 1 }); rec('real-address-on-sim-ledger', false, 'accepted'); } catch (e) { rec('real-address-on-sim-ledger', true, e.code); }
  const scratch = createEvidenceLog({ clock: { now: () => ctx.now() } });
  scratch.append({ type: 'system', id: 'chaos' }, 'a', { n: 1 }); scratch.append({ type: 'system', id: 'chaos' }, 'b', { n: 2 });
  const ev = clone(scratch.entries()); ev[0].data = { tampered: true };
  rec('tampered-evidence', !verifyChain(ev).ok, 'hash chain detects the edit');
  try { createRuntime({ registry: { get: () => null, size: 0 }, clock: {}, evidence: {}, environment: 'live' }); rec('live-environment', false, 'created'); } catch (e) { rec('live-environment', e.code === 'LIVE_ACTION_DISABLED', e.code); }
  ctx.log('chaos', { faults: results.length, allClosed: results.every((r) => r.failedClosed) });
  return report(ctx, 'chaos', { results, allFailedClosed: results.every((r) => r.failedClosed), scope: 'sandbox components only' });
}

export async function example() { return {}; }
