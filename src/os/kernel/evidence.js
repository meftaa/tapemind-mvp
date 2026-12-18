// Append-only, hash-chained local evidence log (the store behind the Audit Trail role and the Audit
// Trail product). Entries can only be appended; a correction is a new entry that links to the one it
// corrects. Nothing here publishes anything: an export is a local file for human review.
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import { canon, sha256, hashOf, clone, deepFreeze } from './canon.js';

export const EVIDENCE_FORMAT = 'tapemind-evidence/1';
export const EXPORT_FORMAT = 'tapemind-evidence-export/1';
export const GENESIS = '0x' + '0'.repeat(64);
export const PUBLICATION_NOTE = 'LOCAL EXPORT ONLY — NOT PUBLISHED, NOT RECORDED ON-CHAIN. Publication or on-chain recording is disabled in this build and would need an explicit, named human authorization outside this tool.';
const MAX_ENTRIES = 200_000;

function entryHash(e) {
  const { hash, ...rest } = e;
  return sha256(canon(rest));
}

export function createEvidenceLog({ clock, file = null, entries = null } = {}) {
  const list = [];
  const now = () => (clock ? clock.now() : 'UNSET-CLOCK');
  const load = (arr) => { for (const e of arr) list.push(deepFreeze(clone(e))); };
  if (entries) load(entries);
  if (file && existsSync(file)) load(readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));

  const log = {
    format: EVIDENCE_FORMAT,
    /** Append one entry. actor = { type: 'role'|'human'|'system', id }. Returns the frozen entry. */
    append(actor, event, data = {}) {
      if (!actor || !['role', 'human', 'system'].includes(actor.type) || typeof actor.id !== 'string') throw new TypeError('evidence actor must be {type, id}');
      if (typeof event !== 'string' || !event) throw new TypeError('evidence event must be a string');
      if (list.length >= MAX_ENTRIES) throw new RangeError('evidence log full (sandbox limit)');
      const prev = list.length ? list[list.length - 1].hash : GENESIS;
      const e = { format: EVIDENCE_FORMAT, seq: list.length, ts: now(), actor: { type: actor.type, id: actor.id }, event, data: clone(data) ?? {}, prev };
      e.hash = entryHash(e);
      deepFreeze(e);
      list.push(e);
      if (file) appendFileSync(file, canon(e) + '\n');
      return e;
    },
    /** Append a correction that links to an earlier entry; the earlier entry is never changed. */
    correct(actor, seq, note, data = {}) {
      if (!Number.isInteger(seq) || seq < 0 || seq >= list.length) throw new RangeError(`no evidence entry ${seq}`);
      return log.append(actor, 'correction', { corrects: seq, correctsHash: list[seq].hash, note: String(note), ...clone(data) });
    },
    entries(filter = null) {
      const out = filter ? list.filter((e) => Object.entries(filter).every(([k, v]) => (k === 'actor' ? e.actor.id === v : e[k] === v))) : list.slice();
      return out;
    },
    get length() { return list.length; },
    head() { return list.length ? list[list.length - 1].hash : GENESIS; },
    verify() { return verifyChain(list); },
    export({ by = null, note = '' } = {}) {
      const entries = list.map((e) => clone(e));
      const bundle = { format: EXPORT_FORMAT, publication: PUBLICATION_NOTE, preparedBy: by, note, count: entries.length, head: log.head(), chain: verifyChain(list), entries };
      bundle.bundleSha256 = hashOf(bundle);
      return bundle;
    },
  };
  return log;
}

/** Re-check every hash link. Returns { ok, checked, firstBad, reason }. */
export function verifyChain(entries) {
  let prev = GENESIS;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.seq !== i) return { ok: false, checked: i, firstBad: i, reason: `sequence gap at ${i}` };
    if (e.prev !== prev) return { ok: false, checked: i, firstBad: i, reason: `entry ${i} does not link to the previous hash` };
    if (entryHash(e) !== e.hash) return { ok: false, checked: i, firstBad: i, reason: `entry ${i} content does not match its hash` };
    prev = e.hash;
  }
  return { ok: true, checked: entries.length, firstBad: null, reason: entries.length ? 'every entry links to the one before it and matches its hash' : 'empty log' };
}

/** Check an export bundle offline: chain links and bundle hash. */
export function verifyExport(bundle) {
  if (!bundle || bundle.format !== EXPORT_FORMAT) return { ok: false, reason: 'not an evidence export' };
  const { bundleSha256, ...rest } = bundle;
  if (hashOf(rest) !== bundleSha256) return { ok: false, reason: 'bundle hash does not match its content' };
  const chain = verifyChain(bundle.entries);
  if (!chain.ok) return { ok: false, reason: chain.reason };
  if (bundle.count !== bundle.entries.length || (bundle.entries.length && bundle.entries.at(-1).hash !== bundle.head)) return { ok: false, reason: 'count or head does not match the entries' };
  return { ok: true, reason: `chain of ${bundle.count} entries verified offline; publication: none` };
}
