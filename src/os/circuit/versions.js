// Local version control for circuit artifacts: an append-only history, a SANDBOX active pointer, and
// human-approved promotion and rollback. Promotion and rollback here only move the sandbox pointer;
// live promotion or rollback (a chain pointer update) is disabled. A rolled-back or changed artifact
// must re-enter verification: the store marks it so.
import { hashOf, clone } from '../kernel/canon.js';
import { InvalidInput } from '../kernel/errors.js';

export const VERSION_FORMAT = 'tapemind-version-history/1';

export function createVersionStore() {
  const history = [];
  const versions = [];
  let active = null;
  const ev = (type, data) => { const e = { seq: history.length, type, ...clone(data) }; e.hash = hashOf({ prev: history.at(-1)?.hash ?? null, e }); history.push(e); return e; };
  const find = (v) => versions.find((x) => x.version === v);
  return {
    add({ netlistSha256, specHash, parent = null, origin = 'unknown' }) {
      if (typeof netlistSha256 !== 'string' || typeof specHash !== 'string') throw new InvalidInput('a version needs netlistSha256 and specHash');
      const v = { version: versions.length + 1, netlistSha256, specHash, parent, origin, verified: false, guardian: null };
      versions.push(v); ev('added', v); return clone(v);
    },
    markVerified(version, reportHash) { const v = find(version); if (!v) throw new InvalidInput(`no version ${version}`); v.verified = true; v.reportHash = reportHash; ev('verified', { version, reportHash }); },
    /** Requires a Guardian decision object and a verifier that says the approval is genuine. */
    promote(version, { guardianDecision, approvalCheck }) {
      const v = find(version);
      if (!v) throw new InvalidInput(`no version ${version}`);
      if (!v.verified) return { ok: false, reason: 'version has no local verification' };
      if (!guardianDecision || guardianDecision.decision !== 'ELIGIBLE_LIVE_ACTION_DISABLED' || guardianDecision.subject?.netlistSha256 !== v.netlistSha256) return { ok: false, reason: 'no matching Guardian eligibility for this exact netlist' };
      if (!approvalCheck?.ok) return { ok: false, reason: `promotion needs a genuine human approval: ${approvalCheck?.reason ?? 'none'}` };
      const prev = active; active = version;
      ev('promoted-sandbox', { version, previous: prev });
      return { ok: true, sandboxActive: version, previous: prev, live: 'DISABLED — only the sandbox pointer moved' };
    },
    rollback(toVersion, { approvalCheck, reason = '' }) {
      const v = find(toVersion);
      if (!v) return { ok: false, reason: `no version ${toVersion}` };
      if (!approvalCheck?.ok) return { ok: false, reason: `rollback needs a genuine human approval: ${approvalCheck?.reason ?? 'none'}` };
      if (!v.verified) return { ok: false, reason: 'target version was never verified' };
      const prev = active; active = toVersion;
      v.reverifyRequired = true;
      ev('rolled-back-sandbox', { from: prev, to: toVersion, reason });
      return { ok: true, sandboxActive: toVersion, previous: prev, reverifyRequired: true, live: 'DISABLED — only the sandbox pointer moved' };
    },
    active: () => active,
    get: (version) => clone(find(version) ?? null),
    list: () => clone(versions),
    history: () => clone(history),
    export: () => ({ format: VERSION_FORMAT, active, versions: clone(versions), history: clone(history) }),
  };
}
