// Role 44 — Chain Agent (P2, deterministic, read-only, human control, write path disabled). Reads the
// SIMULATED chain fixture and prepares an unsigned call preview for a human. Sending, signing and
// tape-out are modelled and DISABLED. Known implementation mismatches are reported as UNRESOLVED:
// this role does not re-read chain state or infer a cause.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('sim.chain');
  const chain = ctx.fixture('chainState');
  if (input.action === 'send' || input.action === 'sign') return report(ctx, 'chain', { result: ctx.live(input.action === 'sign' ? 'live.sign' : 'live.tx', { method: input.method ?? null }), broadcast: false });
  if (input.action === 'tapeout') return report(ctx, 'chain', { result: ctx.live('live.tapeout', {}), tapedOut: false });
  const mismatches = chain.processors.filter((p) => p.implementationHash !== p.pinnedImplementationHash).map((p) => ({ processor: p.address, status: 'UNRESOLVED', note: 'Not re-read and no cause inferred; needs human review.' }));
  const preview = input.method ? { chain: chain.chain.id, to: input.to ?? 'sim:processor-1', method: String(input.method).slice(0, 40), args: input.args ?? [], value: 0, unsigned: true, simulated: true, broadcast: 'DISABLED', forHumanReview: true } : null;
  return report(ctx, 'chain', { chain: chain.chain, head: chain.blocks.at(-1), processors: chain.processors.map((p) => ({ address: p.address, sealed: p.sealed })), implementationMismatches: mismatches, callPreview: preview, source: chain.provenance });
}

export async function example() { return { method: 'eval', args: [1, 0] }; }
