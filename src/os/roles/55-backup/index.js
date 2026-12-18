// Role 55 — Backup (P1, deterministic). Hash-manifested snapshot of the evidence log, a restore test on
// a copy, corruption detection, and a secret scan (refuses to include likely keys, wallet recovery words or
// passwords). Snapshots stay local.
import { report } from '../_shared.js';
import { WALLET_SECRET_WORDS } from '../../kernel/secret-words.js';
import { verifyChain } from '../../kernel/evidence.js';
import { hashOf, clone } from '../../kernel/canon.js';

export const SECRET_PATTERNS = Object.freeze([
  ['hex-private-key', /\b(0x)?[0-9a-fA-F]{64}\b/],
  ['private-key-block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['wallet-recovery-words', WALLET_SECRET_WORDS],
  ['password', /\b(password|passwd|credentials)\s*[:=]/i],
]);

export function scanSecrets(obj, ignoreKeys = ['hash', 'prev', 'outputHash', 'inputHash', 'reportHash', 'proposalHash', 'netlistSha256', 'specHash', 'subjectHash', 'datasetHash', 'correctsHash', 'bundleSha256', 'head', 'tag', 'implementationHash', 'pinnedImplementationHash']) {
  const hits = [];
  const walk = (v, path) => {
    if (typeof v === 'string') { for (const [n, re] of SECRET_PATTERNS) if (re.test(v)) hits.push({ path, pattern: n }); }
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!ignoreKeys.includes(k) && !/(Hash|Sha256|hash|sha256)$/.test(k)) walk(x, `${path}.${k}`);
  };
  walk(obj, '$');
  return hits;
}

export async function run(input, ctx) {
  const entries = ctx.evidenceView();
  const copy = clone(entries);
  if (input.simulateCorruption && copy.length) copy[Math.floor(copy.length / 2)].event = 'tampered';
  const restore = verifyChain(copy);
  const secrets = scanSecrets(input.extra ? { entries, extra: input.extra } : { entries });
  const manifest = { count: entries.length, head: entries.at(-1)?.hash ?? null, snapshotHash: hashOf(entries) };
  const ok = restore.ok && secrets.length === 0;
  if (ok) ctx.state.set(`snapshot:${manifest.snapshotHash}`, { manifest, takenAt: ctx.now() });
  ctx.log('backup', { ok, snapshotHash: manifest.snapshotHash, corruption: !restore.ok, secrets: secrets.length });
  return report(ctx, 'backup', { manifest, restoreTest: restore, corruptionAlert: !restore.ok, secretScan: secrets, stored: ok, location: 'local sandbox state only' });
}

export async function example() { return {}; }
