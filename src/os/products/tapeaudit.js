// TapeAudit (named product, local re-implementation): file-integrity and evidence-presence checks for a
// node's files. Hash, source, retention and availability are checked and reported SEPARATELY, because a
// matching hash says nothing about where a file came from, how long it is kept or whether it is true.
// The owner's own TapeAudit project was not supplied; this component is not an integration with it.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { sha256, hashOf } from '../kernel/canon.js';

export const TAPEAUDIT_FORMAT = 'tapemind-tapeaudit/1';
export const TAPEAUDIT_LIMITS = 'A hash match shows the file bytes equal the declared hash. It does not show the content is true, the source is honest, or the file will stay available. Source, retention and availability are separate checks.';
export const REQUIRED_EVIDENCE = Object.freeze(['role:verification', 'human_approval', 'role:guardian_decision']);

function safePath(root, p) {
  if (typeof p !== 'string' || !p || isAbsolute(p)) return null;
  const full = resolve(root, p);
  const rel = relative(resolve(root), full);
  return rel.startsWith('..') || isAbsolute(rel) ? null : full;
}

/** Build a manifest for files under root (declared source and retention are the caller's statements). */
export function makeManifest(root, files, { source = 'local operator', retainUntil = null } = {}) {
  return { format: 'tapemind-node-manifest/1', files: files.map((p) => { const f = safePath(root, p); return { path: p, sha256: f && existsSync(f) ? sha256(readFileSync(f)) : null, source, retainUntil }; }) };
}

/** Audit files under root against a manifest. nowIso comes from the simulated clock. */
export function auditFiles({ root, manifest, nowIso, evidenceEntries = null, requiredEvidence = REQUIRED_EVIDENCE }) {
  const now = Date.parse(nowIso);
  const files = (manifest?.files ?? []).map((m) => {
    const full = safePath(root, m.path);
    const r = { path: m.path, hash: 'UNKNOWN', source: m.source ? 'DECLARED' : 'MISSING', retention: 'UNDECLARED', availability: 'MISSING' };
    if (!full) { r.availability = 'REJECTED_PATH'; return r; }
    if (existsSync(full) && statSync(full).isFile()) {
      r.availability = 'PRESENT';
      const h = sha256(readFileSync(full));
      r.observedSha256 = h;
      r.hash = !m.sha256 ? 'NO_DECLARED_HASH' : h === m.sha256 ? 'MATCH' : 'MISMATCH';
    }
    if (m.retainUntil) r.retention = Date.parse(m.retainUntil) > now ? 'WITHIN_RETENTION' : 'RETENTION_EXPIRED';
    return r;
  });
  const evidence = evidenceEntries ? requiredEvidence.map((ev) => ({ event: ev, present: evidenceEntries.some((e) => e.event === ev) })) : null;
  const problems = files.filter((f) => f.hash !== 'MATCH' || f.availability !== 'PRESENT' || f.source !== 'DECLARED' || f.retention === 'RETENTION_EXPIRED').length + (evidence ?? []).filter((e) => !e.present).length;
  const out = { format: TAPEAUDIT_FORMAT, checkedAt: nowIso, overall: problems ? 'ATTENTION' : 'ALL_DECLARED_CHECKS_OK', files, evidencePresence: evidence, limits: TAPEAUDIT_LIMITS };
  out.reportHash = hashOf(out);
  return out;
}
