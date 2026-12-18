// Audit Trail (named product): the append-only local evidence log, exported as a verifiable local file.
// "Public audit" here means a file anyone can re-check offline. It is never published or recorded
// on-chain by this build.
import { writeFileSync, readFileSync } from 'node:fs';
import { verifyChain, PUBLICATION_NOTE, EXPORT_FORMAT } from '../kernel/evidence.js';
import { hashOf } from '../kernel/canon.js';

export function exportAuditTrail(evidence, { file = null, by = null, note = '' } = {}) {
  const bundle = evidence.export({ by, note });
  if (file) writeFileSync(file, JSON.stringify(bundle, null, 2) + '\n');
  return bundle;
}

/** Re-check an exported bundle offline: chain links, entry hashes and the bundle hash. */
export function verifyExport(bundleOrFile) {
  const b = typeof bundleOrFile === 'string' ? JSON.parse(readFileSync(bundleOrFile, 'utf8')) : bundleOrFile;
  const problems = [];
  if (b?.format !== EXPORT_FORMAT) problems.push('not a TapeMind evidence export');
  const chain = verifyChain(b?.entries ?? []);
  if (!chain.ok) problems.push(`chain broken: ${chain.reason ?? 'unknown'}`);
  const { bundleSha256, ...rest } = b ?? {};
  if (hashOf(rest) !== bundleSha256) problems.push('bundle hash does not match its contents');
  if (b?.head !== (b?.entries?.at(-1)?.hash ?? null) && b?.entries?.length) problems.push('head does not match the last entry');
  return { ok: problems.length === 0, problems, count: b?.entries?.length ?? 0, publication: PUBLICATION_NOTE };
}

export function publishAuditTrail() { return Object.freeze({ performed: false, status: 'DISABLED', reason: PUBLICATION_NOTE }); }
