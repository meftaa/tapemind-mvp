// Offline only. The two unmodified signed fixtures exercise the real WebCrypto verifier.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checkVerificationConfig, evaluateConfig } from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG as shipped } from '../../src/wallet/testnet-config.js';
import { verifyRecipient, inspectAllowlistDocument } from '../../src/wallet/verification.js';
import { forbidNetwork } from './mocks.js';

let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const source1 = read('./fixtures/seq1.signed.json');
const source2 = read('../../allowlist/pending/bsc-testnet-allowlist-seq2.signed.json');
const first = JSON.parse(source1);
const next = JSON.parse(source2);
const bundle = { format: 'tapemind-allowlist-overlap/1', documents: [first, next] };
const config = (patch = {}) => ({ ...shipped, verification: { ...shipped.verification, renewal: 'overlap-v1', ...patch } });
const B = first.payload.recipients[0];
const other = '0x' + '11'.repeat(20);
const start = Date.parse('2026-12-20T10:02:00Z');
const flip = Date.parse('2026-12-26T08:55:00Z');
const end = Date.parse('2027-01-02T08:00:00Z');
const inspect = (doc, nowMs, cfg = config(), subtle) =>
  inspectAllowlistDocument({ docText: JSON.stringify(doc), config: cfg, nowMs, subtle });
const check = (ms, { cfg = config(), recipient = B, ...deps } = {}) => verifyRecipient({
  config: cfg, chainId: 97, recipient, deps: { now: () => ms, fetchDocument: async () => JSON.stringify(bundle), ...deps },
});

test('renewal: independently pinned signed fixtures reproduce single-file rollover boundaries', async () => {
  const hash = (text) => createHash('sha256').update(text).digest('hex');
  assert.equal(hash(source1), 'f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001');
  assert.equal(hash(source2), 'f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c');
  assert.deepEqual(next.payload.recipients, [B]);
  assert.equal((await inspect(next, flip - 1, shipped)).status, 'UNCERTAIN');
  assert.equal((await inspect(next, flip, shipped)).status, 'VALID');
  assert.equal((await inspect(first, Date.parse('2026-12-27T09:07:00Z'), shipped)).status, 'STALE');
  assert.equal((await inspect(next, end, shipped)).status, 'STALE');
});

test('renewal: explicit config and new owner review required, no silent format downgrade', async () => {
  assert.equal(shipped.verification.renewal, undefined);
  assert.equal(evaluateConfig(config()).status, 'NOT_REVIEWED');
  assert.equal(evaluateConfig(config()).transfersEnabled, false);
  for (const patch of [{ renewal: null }, { renewal: 'unknown' }, { chainId: 56 }]) {
    assert.equal(checkVerificationConfig(config(patch).verification).ok, false);
  }
  assert.equal((await inspect(bundle, flip, shipped)).status, 'UNTRUSTED');
  assert.equal((await inspect(first, flip)).status, 'UNTRUSTED');
  assert.equal((await check(flip, { cfg: shipped })).eligible, false);
});

test('renewal: offline inspector and wallet agree at every boundary, skew inclusive, expiry exclusive', async () => {
  for (const [time, expected] of [
    [start - 1, 'UNCERTAIN'], [start, 1], [flip - 1, 1], [flip, 2],
    [Date.parse('2026-12-27T09:07:00Z'), 2], [end - 1, 2], [end, 'STALE'],
  ]) {
    const offline = await inspect(bundle, time);
    const online = await check(time);
    if (typeof expected === 'string') {
      assert.equal(offline.status, expected);
      assert.equal(online.status, expected);
      assert.equal(online.eligible, false);
    } else {
      assert.equal(offline.status, 'VALID');
      assert.equal(online.status, 'VERIFIED');
      assert.equal(online.evidence.sequence, expected);
      assert.equal(online.evidence.documentDigest, offline.summary.documentDigest);
      assert.equal(online.evidence.nextActivationAt, expected === 1 ? new Date(flip).toISOString() : undefined);
      const solo = await inspect(expected === 1 ? first : next, time, shipped);
      assert.equal(offline.summary.documentDigest, solo.summary.documentDigest);
    }
  }
  assert.equal((await check(flip, { recipient: other })).status, 'NOT_VERIFIED');
});

test('renewal: neither an inactive nor a future member may have an invalid signature', async () => {
  for (const [index, time] of [[0, end - 1], [1, flip - 1]]) {
    const bad = structuredClone(bundle);
    bad.documents[index].payload.recipients = [other];
    assert.equal((await inspect(bad, time)).status, 'UNTRUSTED');
    const r = await check(time, { fetchDocument: async () => bad });
    assert.equal(r.status, 'UNTRUSTED');
    assert.match(r.reasons[0], /signature does not verify/);
    assert.equal(r.eligible, false);
  }
});

test('renewal: malformed wrappers, missing, extra, reversed or duplicate members fail closed', async () => {
  for (const doc of [
    null, [first, next], { ...bundle, documents: [first, { ...next, extra: true }] }, { ...bundle, fallback: true }, { ...bundle, format: 'unknown' },
    ...[[], [first], [first, next, next], [next, first], [first, first], [null, next]].map(documents => ({ ...bundle, documents })),
  ]) assert.equal((await inspect(doc, flip)).status, 'UNTRUSTED');
});

test('renewal: the active list must meet the owner sequence floor and age policy', async () => {
  assert.equal((await check(flip - 1, { cfg: config({ minSequence: 2 }) })).status, 'STALE');
  assert.equal((await check(flip, { cfg: config({ minSequence: 2 }) })).evidence.sequence, 2);
  assert.equal((await check(flip, { cfg: config({ minSequence: 3 }) })).status, 'STALE');
  assert.equal((await check(flip, { cfg: config({ maxDocumentAgeSeconds: 86400 }) })).status, 'UNTRUSTED');
  assert.equal((await inspect(bundle, NaN)).status, 'UNCERTAIN');
  assert.equal((await check(NaN)).status, 'UNCERTAIN');
});

test('renewal: final check clock governs network latency at activation and expiry', async () => {
  const delayed = (from, to) => {
    let t = from;
    return check(from, { now: () => t, fetchDocument: async () => { t = to; return bundle; } });
  };
  const r = await delayed(flip - 1, flip);
  assert.equal(r.evidence.sequence, 2);
  assert.equal(r.checkedAt, new Date(flip).toISOString());
  assert.equal((await delayed(end - 1, end)).status, 'STALE');
  assert.equal((await delayed(flip, flip - 1)).status, 'UNCERTAIN');
});

test('renewal: every configured mirror must return the same entire pair', async () => {
  const urls = ['https://a.invalid/list', 'https://b.invalid/list'];
  const both = (second, subtle) => check(flip - 1, {
    subtle,
    cfg: config({ documentUrls: urls }),
    fetchDocument: async url => {
      if (url === urls[0]) return bundle;
      if (!second) throw new Error('no response');
      return second;
    },
  });
  assert.equal((await both(JSON.stringify(bundle, null, 2))).evidence.copies, 2);
  assert.equal((await both()).status, 'UNAVAILABLE');
  assert.equal((await both(first)).status, 'UNTRUSTED');
  const disagreement = structuredClone(bundle);
  disagreement.documents[1].payload.recipients = [other];
  assert.equal((await both(disagreement, policyOnly)).status, 'CONTRADICTORY');
});

// Policy-only fixtures deliberately vary fields independently of signature verification.
// The real pinned signatures and failure behavior are exercised separately above.
const policyOnly = { importKey: async () => ({}), verify: async () => true };
const alteredNext = patch => ({ ...bundle, documents: [first, { ...next, payload: { ...next.payload, ...patch } }] });

test('renewal policy: no gaps, regressions, foreign bindings or malformed dates in a future list', async () => {
  for (const patch of [
    { sequence: 3 }, { chainId: 56 }, { issuer: 'different' }, { tokenContract: other },
    { issuedAt: first.payload.issuedAt }, { issuedAt: first.payload.expiresAt },
    { issuedAt: '2026-12-26T24:00:00Z' }, { expiresAt: first.payload.expiresAt },
    { issuedAt: '2026-12-26' }, { expiresAt: '2027-01-03T09:00:00Z' },
    { recipients: [other, other] },
  ]) {
    const r = await inspect(alteredNext(patch), flip - 1, config(), policyOnly);
    assert.equal(r.status, 'UNTRUSTED', JSON.stringify(patch));
  }
});

test('renewal policy: a removed recipient loses eligibility exactly at cutover, without union or fallback', async () => {
  const opts = { fetchDocument: async () => alteredNext({ recipients: [other] }), subtle: policyOnly };
  assert.equal((await check(flip - 1, opts)).status, 'VERIFIED');
  assert.equal((await check(flip - 1, { ...opts, recipient: other })).status, 'NOT_VERIFIED');
  assert.equal((await check(flip, opts)).status, 'NOT_VERIFIED');
  assert.equal((await check(flip, { ...opts, recipient: other })).status, 'VERIFIED');
  assert.equal((await check(end, opts)).status, 'STALE');
});
