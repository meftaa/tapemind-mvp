// Role 73 — Energy (P2, deterministic). Measures resource use (NAND count, logic depth, a simple
// simulated evaluation-cost model, sandbox steps) and suggests savings. A suggestion counts only if the
// cheaper candidate is re-verified on every input; it is not gas, latency or money.
import { evaluateCandidate } from '../../circuit/sandbox-arena.js';
import { optimizeNetlist } from '../../circuit/optimize.js';
import { report, normalizePolicy, policyToSpec, fromHex, toHex, exampleCandidate, SPEND_CAP_POLICY } from '../_shared.js';

export const COST_MODEL = 'Simulated evaluation-cost units = 1 per NAND gate evaluated. A sandbox model, not gas, latency or money.';

export async function run(input, ctx) {
  ctx.require('compute.verify');
  const p = normalizePolicy(input.policy); const spec = policyToSpec(p);
  const bytes = fromHex(input.netlistHex);
  const now = evaluateCandidate(spec, bytes);
  const opt = optimizeNetlist(bytes, spec.inputs.length);
  const re = evaluateCandidate(spec, opt.bytes);
  const saving = re.passed && re.nandCount < now.nandCount;
  return report(ctx, 'energy', { measured: { nandCount: now.nandCount, logicDepth: now.logicDepth, simCostUnits: now.nandCount, sandboxSteps: ctx.steps() }, suggestion: saving ? { netlistHex: toHex(opt.bytes), nandCount: re.nandCount, reverified: true, saving: now.nandCount - re.nandCount } : null, rejected: !re.passed ? 'optimised version failed re-verification' : null, costModel: COST_MODEL });
}

export async function example() { return { policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate(SPEND_CAP_POLICY, { cmpStyle: 'priority-or' }).netlistHex }; }
