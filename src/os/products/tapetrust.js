// TapeTrust (named product, local re-implementation): a trust/evidence layer. It turns recorded evidence
// (verification, watcher, guardian, audit, relay health) into a deterministic, explainable trust
// summary with full provenance and stated limits. It is NOT a safety verdict, NOT a signature and NOT an
// on-chain attestation. Only a named human (scope trust-update) can change the scoring weights.
// The owner's own TapeTrust project was not supplied; this is not an integration with it.
import { hashOf, clone } from '../kernel/canon.js';

export const TAPETRUST_FORMAT = 'tapemind-tapetrust/1';
export const DEFAULT_WEIGHTS = Object.freeze({ verification: 40, watcher: 20, guardian: 20, audit: 10, relays: 10 });
export const TAPETRUST_LIMITS = 'A summary of recorded local evidence only. It never says a circuit, wallet, data source or system is safe. Unsigned local attestation: not published, not on-chain.';

export function createTapeTrust({ human = null } = {}) {
  let weights = { ...DEFAULT_WEIGHTS };
  const changes = [];
  return {
    weights: () => clone(weights),
    changes: () => clone(changes),
    /** Weights change only with a genuine human approval of the exact new weights. */
    updateWeights(newWeights, approval) {
      const check = human ? human.verify(approval, { scope: 'trust-update', subject: newWeights }) : { ok: false, reason: 'no human console' };
      if (!check.ok) return { ok: false, reason: `weights unchanged: ${check.reason}` };
      const total = Object.values(newWeights).reduce((a, b) => a + b, 0);
      if (total !== 100 || Object.values(newWeights).some((v) => !Number.isInteger(v) || v < 0)) return { ok: false, reason: 'weights must be non-negative whole numbers adding to 100' };
      changes.push({ from: weights, to: clone(newWeights), approvalId: approval.id });
      weights = clone(newWeights);
      return { ok: true, weights: clone(weights) };
    },
    summarize({ subject, verification, watch, guardian, audit, relays }) {
      const parts = [];
      const add = (id, got, detail, source) => parts.push({ id, weight: weights[id], earned: got ? weights[id] : 0, detail, provenance: source ? { hash: hashOf(source), kind: source.format ?? source.kind ?? 'record' } : { hash: null, kind: 'missing' } });
      add('verification', verification?.outcome === 'VERIFIED_AGAINST_SPEC' && verification?.netlistSha256 === subject?.netlistSha256, `verifier: ${verification?.outcome ?? 'missing'}`, verification);
      add('watcher', watch?.overall === 'OK', `watcher: ${watch?.overall ?? 'missing'}`, watch);
      add('guardian', guardian?.decision === 'ELIGIBLE_LIVE_ACTION_DISABLED', `guardian: ${guardian?.decision ?? 'missing'}`, guardian);
      add('audit', audit?.overall === 'ALL_DECLARED_CHECKS_OK' || audit?.chain?.ok === true, `audit: ${audit?.overall ?? (audit?.chain?.ok ? 'chain ok' : 'missing')}`, audit);
      add('relays', Boolean(relays) && relays.relays.filter((r) => r.allowListed).every((r) => r.health === 'HEALTHY'), `relays: ${relays ? relays.relays.map((r) => `${r.relay}=${r.health}`).join(', ') : 'missing'}`, relays);
      const score = parts.reduce((a, p) => a + p.earned, 0);
      const band = score >= 90 ? 'STRONG_LOCAL_EVIDENCE' : score >= 60 ? 'PARTIAL_LOCAL_EVIDENCE' : 'WEAK_OR_MISSING_EVIDENCE';
      const out = { format: TAPETRUST_FORMAT, subject: clone(subject ?? null), score, band, parts, weights: clone(weights), attestation: { signed: false, published: false, onChain: false, note: 'Local unsigned summary' }, notASafetyVerdict: true, limits: TAPETRUST_LIMITS };
      out.summaryHash = hashOf(out);
      return out;
    },
  };
}
