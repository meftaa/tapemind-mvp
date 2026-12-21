// Role 1 — Circuit Verifier (P0, deterministic, read-only). Exhaustive local TAP-02 check of a netlist
// against a declared spec (or a reviewed policy). Reproducible: same inputs, same reportHash.
import { verifyLocal } from '../../circuit/local-verify.js';
import { report, specFrom, exampleCandidate, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.spec'); ctx.require('read.netlist'); ctx.require('compute.verify');
  if (typeof input.netlistHex !== 'string') throw new TypeError('netlistHex is required');
  const spec = specFrom(input);
  ctx.tick(2 ** spec.inputs.length);
  const v = await verifyLocal({ spec, netlist: input.netlistHex, nIn: input.nIn, nOut: input.nOut });
  ctx.log('verification', { outcome: v.outcome, specHash: v.specHash, netlistSha256: v.netlistSha256, reportHash: v.reportHash });
  return report(ctx, 'verification', { verification: { ...v, spec }, limits: 'Bounded to the stated spec and inputs (at most 12 input bits for exhaustive checks). Proves nothing about the spec being right, data being true, or any wallet or system being safe.' });
}

export async function example() { const c = exampleCandidate(); return { policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex }; }
