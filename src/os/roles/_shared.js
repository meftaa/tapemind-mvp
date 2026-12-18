// Helpers shared by the 73 role units. A deterministic role returns a report; an LLM-assisted role
// returns an untrusted proposal (authority 'none'). Neither is ever an approval or an authorization.
import { proposal } from '../kernel/proposer.js';
import { hashOf } from '../kernel/canon.js';
import { normalizePolicy, policyToSpec, policyHash, SPEND_CAP_POLICY } from '../circuit/policy.js';
import { compilePolicy } from '../circuit/compiler.js';
import { bytesToHex, hexToBytes } from '../../core/hex.js';
import { normalizeSpec } from '../../core/spec.js';

export const SIM_LABEL = 'SIMULATION — sandbox only; nothing live was done.';

export function report(ctx, kind, body = {}) {
  if (!ctx.can('write.candidate')) ctx.require('write.report');
  const r = { format: 'tapemind-role-report/1', role: ctx.role.unitId, kind, environment: 'sandbox', authority: 'none', simulatedClock: ctx.now(), ...body };
  r.reportHash = hashOf(r);
  return r;
}

export function propose(ctx, kind, content, opts = {}) {
  ctx.require('write.proposal');
  return { ...proposal(kind, content, opts), role: ctx.role.unitId, simulatedClock: ctx.now() };
}

export function specFrom(input) {
  if (input.spec) return normalizeSpec(input.spec).spec;
  if (input.policy) return policyToSpec(normalizePolicy(input.policy));
  throw new TypeError('input needs a spec or a policy');
}

export const toHex = (b) => bytesToHex(b);
export const fromHex = (h) => hexToBytes(h);
export { normalizePolicy, policyToSpec, policyHash, SPEND_CAP_POLICY, compilePolicy };

/** A compiled spend-cap candidate used by examples. */
export function exampleCandidate(policy = SPEND_CAP_POLICY, options = {}) {
  const c = compilePolicy(policy, options);
  return { netlistHex: bytesToHex(c.bytes), nIn: c.nIn, nOut: 1, netlistSha256: c.netlistSha256 };
}

export function need(cond, msg) { if (!cond) throw new TypeError(msg); }
export const worst = (states) => ['FAIL', 'UNKNOWN', 'WARNING', 'OK'].find((s) => states.includes(s)) ?? 'UNKNOWN';
