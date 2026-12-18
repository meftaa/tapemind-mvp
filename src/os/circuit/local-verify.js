// Deterministic wrapper around the existing local TAP-02 check (src/core/verify.js, unchanged).
// Wall-clock timestamps are removed so that the same inputs give the same report and hash.
// LOCAL SIMULATION ONLY: no chain is read, and this says nothing about any deployed circuit.
import { verifyNetlistLocally, STATUS } from '../../core/verify.js';
import { normalizeSpec } from '../../core/spec.js';
import { hexToBytes, bytesToHex } from '../../core/hex.js';
import { hashOf } from '../kernel/canon.js';

export { STATUS };
export const LOCAL_ONLY_NOTE = 'Local simulation only: exhaustive over every input combination of the stated spec. Not an on-chain verification, not a proof that the spec is the right policy, the data is true, or any wallet or system is safe.';

export function toBytes(netlist) {
  if (netlist instanceof Uint8Array) return netlist;
  if (typeof netlist === 'string') return hexToBytes(netlist);
  if (Array.isArray(netlist)) return Uint8Array.from(netlist);
  throw new TypeError('netlist must be hex, bytes or an array of bytes');
}

export async function verifyLocal({ spec, netlist, nIn, nOut }) {
  const s = normalizeSpec(spec).spec ?? normalizeSpec(spec);
  const bytes = toBytes(netlist);
  const r = await verifyNetlistLocally({ netlistBytes: bytes, nIn: nIn ?? s.inputs.length, nOut: nOut ?? s.outputs.length, spec: s });
  delete r.startedAt; delete r.finishedAt;
  const outcome = r.localOutcome ?? STATUS.UNSUPPORTED;
  return {
    format: 'tapemind-os-local-verification/1',
    outcome,
    verified: outcome === STATUS.VERIFIED,
    specHash: r.spec.hash,
    netlistSha256: r.netlist.sha256,
    netlistHex: bytesToHex(bytes),
    coverage: r.coverage,
    mismatchCount: r.mismatchCount,
    counterexamples: r.counterexamples,
    reason: r.reason,
    note: LOCAL_ONLY_NOTE,
    reportHash: hashOf({ outcome, spec: r.spec.hash, net: r.netlist.sha256, cov: r.coverage, mism: r.mismatchCount, cex: r.counterexamples }),
  };
}
