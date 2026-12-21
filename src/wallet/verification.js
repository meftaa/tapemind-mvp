// BEM recipient verification preflight (src/wallet/).
//
// "Verified" here means exactly one thing: the owner-configured verification source lists this
// exact recipient address for this exact chain (and token, for a signed allowlist), checked just
// now. It is NOT identity or KYC, NOT a legal status, and NOT a guarantee that the recipient is
// trustworthy. Display names, profiles, transaction history, address format, wallet labels and
// any unconfigured API are never used.
//
// Every check is deterministic for its inputs (reader answers, documents, the `now` value) and
// fails closed: an unavailable, stale, contradictory, untrusted or uncertain answer is never
// VERIFIED. Nothing is cached: each call reads its source again. There is no override argument.
//
// Two source kinds, both supplied by the owner in src/wallet/config.js:
//   onchain-registry : a view function taking (address) and returning bool, on a registry contract
//                      whose runtime code hash is pinned. Read at one pinned block per reader, through
//                      every configured reader (the connected wallet and/or owner-listed https RPC
//                      URLs); every reader must answer and all must agree. No retry, no endpoint rotation.
//   signed-allowlist : a JSON document signed with the owner's Ed25519 key (WebCrypto), bound to
//                      chain ID, token contract, issuer, sequence and an expiry window. Every listed
//                      copy must be byte-identical after canonicalisation. In opt-in overlap-v1
//                      mode every copy must contain the same two signed, overlapping lists.

import { keccak256 } from '../core/keccak.js';
import { canonicalJson, hexToBytes, utf8, redactUrl } from '../core/hex.js';
import { createRpcClient } from '../core/rpc.js';
import { parseAddress, parseChainId } from './address.js';
import { checkVerificationConfig, isRefusedMainnet, isAcceptedTestChain } from './config.js';

export const RESULT_FORMAT = 'tapemind-recipient-verification/1';
export const ALLOWLIST_FORMAT = 'tapemind-bem-recipient-allowlist/1';
export const RENEWAL_FORMAT = 'tapemind-allowlist-overlap/1';
export const MEANING = 'Verified means only that the configured source lists this exact address for this chain at the time shown. It is not identity/KYC, not a legal status and not a guarantee that the recipient is trustworthy.';
/** What a VERIFIED result means for each kind of source, shown next to the general MEANING. */
export const SOURCE_MEANING = Object.freeze({
  'signed-allowlist': 'This source is an allowlist that the owner signed with their own key. VERIFIED proves only that the owner listed this exact address for this exact chain and token contract in a list that is still valid. It does not prove who controls the address, identity, KYC or that the recipient is trustworthy.',
  'onchain-registry': 'This source is an on-chain registry contract. VERIFIED proves only that the registry returned true for this exact address on this exact chain at the block shown. It does not prove identity, KYC or that the recipient is trustworthy.',
});
const FUTURE_SKEW_S = 300;

export const STATUSES = Object.freeze(['VERIFIED', 'NOT_VERIFIED', 'MALFORMED_ADDRESS', 'NOT_CONFIGURED', 'CHAIN_MISMATCH', 'UNAVAILABLE', 'STALE', 'CONTRADICTORY', 'UNTRUSTED', 'UNCERTAIN']);
// When readers fail in different ways, the reported status follows this order (first wins).
const FAILURE_ORDER = ['UNTRUSTED', 'CONTRADICTORY', 'UNCERTAIN', 'STALE', 'UNAVAILABLE'];

class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }

function result({ status, chainId, recipient, tokenContract, source, nowMs, evidence = null, reasons = [] }) {
  const core = {
    format: RESULT_FORMAT, status, eligible: status === 'VERIFIED',
    chainId: chainId ?? null, recipient: recipient ?? null, tokenContract: tokenContract ?? null,
    source: source ?? null, checkedAt: nowMs === null ? null : new Date(nowMs).toISOString(), evidence, reasons,
  };
  const bindingDigest = keccak256(canonicalJson(core));
  return deepFreeze({ ...core, bindingDigest, meaning: MEANING, sourceMeaning: (source && SOURCE_MEANING[source.kind]) ?? null });
}
const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };

/**
 * Check one recipient.
 * @param {object} args
 * @param {object} args.config          the whole BEM config (token + verification)
 * @param {number} args.chainId         chain ID the connected wallet reports now
 * @param {string} args.recipient       recipient exactly as entered
 * @param {object} [args.deps]
 *   now()                  -> ms since epoch (injected so results are reproducible)
 *   walletReader(method, params) -> wallet read (connection.read), used when useWalletReader is true
 *   makeRpcReader(url)     -> (method, params) => Promise; default: read-only rpc client, no retries
 *   fetchDocument(url)     -> Promise<string|object>; default: one GET with fetch, no retries
 *   subtle                 -> WebCrypto SubtleCrypto (default globalThis.crypto.subtle)
 */
export async function verifyRecipient({ config, chainId, recipient, deps = {} } = {}) {
  const now = deps.now ?? (() => Date.now());
  const nowMs = now();
  const v = config?.verification ?? null;
  const tokenContract = config?.token?.contract ?? null;
  const base = { chainId, tokenContract, nowMs };

  if (!Number.isFinite(nowMs) || !Number.isFinite(new Date(nowMs).getTime())) {
    return result({ ...base, nowMs: null, status: 'UNCERTAIN', recipient: null, reasons: ['A valid clock is required to check the source.'] });
  }
  const parsed = parseAddress(recipient);
  if (!parsed.ok) return result({ ...base, status: 'MALFORMED_ADDRESS', recipient: null, reasons: [parsed.message] });
  const to = parsed.address;
  const cfg = checkVerificationConfig(v);
  if (!cfg.ok) return result({ ...base, status: 'NOT_CONFIGURED', recipient: to, reasons: ['No owner-provided verification source is configured.', ...cfg.missing.map((m) => `missing ${m}`), ...cfg.problems] });
  const source = Object.freeze({ kind: v.kind, id: v.kind === 'onchain-registry' ? v.registry : v.issuer, description: v.source, chainId: v.chainId });
  if (config.mode === 'testnet' && (isRefusedMainnet(chainId) || isRefusedMainnet(v.chainId))) {
    return result({ ...base, status: 'CHAIN_MISMATCH', recipient: to, source, reasons: ['Testnet mode refuses mainnet chains.'] });
  }
  if (config.mode === 'testnet' && (!isAcceptedTestChain(chainId) || !isAcceptedTestChain(v.chainId))) {
    return result({ ...base, status: 'CHAIN_MISMATCH', recipient: to, source, reasons: ['Testnet mode accepts only the listed test networks (BSC Testnet, chain 97).'] });
  }
  if (parseChainId(chainId) === null || chainId !== v.chainId || (config.token?.chainId != null && chainId !== config.token.chainId)) {
    return result({ ...base, status: 'CHAIN_MISMATCH', recipient: to, source, reasons: [`The wallet is on chain ${chainId}; the verification source is for chain ${v.chainId}.`] });
  }
  try {
    const out = v.kind === 'onchain-registry'
      ? await checkRegistry(v, to, nowMs, deps)
      : await checkAllowlist(v, to, nowMs, deps, tokenContract);
    return result({ ...base, nowMs: out.checkedMs ?? nowMs, status: out.listed ? 'VERIFIED' : 'NOT_VERIFIED', recipient: to, source, evidence: out.evidence, reasons: out.listed ? [] : ['The configured source does not list this address for this chain.'] });
  } catch (e) {
    const status = e instanceof Fail ? e.status : 'UNAVAILABLE';
    return result({ ...base, status, recipient: to, source, evidence: e.evidence ?? null, reasons: [e instanceof Fail ? e.message : 'Verification failed unexpectedly.'] });
  }
}

// ---------- on-chain registry ----------

const HEX32 = /^0x[0-9a-f]{64}$/;
const QTY = /^0x(0|[1-9a-f][0-9a-f]{0,15})$/;

async function readRegistryOnce(read, id, v, to, nowMs) {
  const r = { reader: id };
  try {
    const cid = parseChainId(await read('eth_chainId', []));
    if (cid !== v.chainId) throw new Fail('UNTRUSTED', `reader ${id} reports chain ${cid}, not ${v.chainId}`);
    const blk = await read('eth_getBlockByNumber', ['latest', false]);
    if (!blk || typeof blk !== 'object' || !QTY.test(blk.number ?? '') || !HEX32.test(String(blk.hash ?? '').toLowerCase()) || !QTY.test(blk.timestamp ?? '')) throw new Fail('UNCERTAIN', `reader ${id} returned a malformed block`);
    r.block = { number: parseInt(blk.number, 16), hash: blk.hash.toLowerCase(), timestamp: parseInt(blk.timestamp, 16) };
    const ageS = Math.floor(nowMs / 1000) - r.block.timestamp;
    if (ageS < -FUTURE_SKEW_S) throw new Fail('UNCERTAIN', `reader ${id}: block time is ${-ageS} s ahead of this computer's clock`);
    if (ageS > v.maxBlockAgeSeconds) throw new Fail('STALE', `reader ${id}: latest block is ${ageS} s old (limit ${v.maxBlockAgeSeconds} s)`);
    const at = blk.number;
    const code = await read('eth_getCode', [v.registry, at]);
    if (typeof code !== 'string' || !/^0x([0-9a-fA-F]{2})*$/.test(code)) throw new Fail('UNCERTAIN', `reader ${id} returned malformed registry code`);
    if (code.length <= 2) throw new Fail('UNTRUSTED', `reader ${id}: no contract code at the registry address`);
    const codeHash = keccak256(hexToBytes(code));
    if (codeHash !== v.registryCodeHash) throw new Fail('UNTRUSTED', `reader ${id}: registry code hash ${codeHash} differs from the configured hash`);
    const data = v.selector + to.slice(2).padStart(64, '0');
    let word;
    try { word = await read('eth_call', [{ to: v.registry, data }, at]); }
    catch (e) { if (e?.kind === 'revert') throw new Fail('UNCERTAIN', `reader ${id}: registry call reverted`); throw e; }
    if (typeof word !== 'string' || !HEX32.test(word.toLowerCase())) throw new Fail('UNCERTAIN', `reader ${id}: registry answer is not one 32-byte word`);
    const w = BigInt(word);
    if (w !== 0n && w !== 1n) throw new Fail('UNCERTAIN', `reader ${id}: registry answer is not a bool`);
    r.listed = w === 1n;
    return r;
  } catch (e) {
    if (e instanceof Fail) { e.reader = r; throw e; }
    const f = new Fail('UNAVAILABLE', `reader ${id} unavailable: ${e?.message ?? e}`);
    f.reader = r;
    throw f;
  }
}

async function checkRegistry(v, to, nowMs, deps) {
  const readers = [];
  if (v.useWalletReader) {
    if (typeof deps.walletReader !== 'function') throw new Fail('UNAVAILABLE', 'the connected wallet reader is not available');
    readers.push({ id: 'connected wallet', read: deps.walletReader });
  }
  const make = deps.makeRpcReader ?? ((url) => { const c = createRpcClient({ url, maxRetries: 0, minGapMs: 0, maxCalls: 20 }); return (m, p) => c.request(m, p); });
  for (const url of v.rpcUrls) readers.push({ id: redactUrl(url), read: make(url) });
  if (readers.length < v.minAgreeingReaders) throw new Fail('UNAVAILABLE', `only ${readers.length} reader(s) available, ${v.minAgreeingReaders} required`);

  const answers = []; const failures = [];
  for (const rd of readers) { // sequential, one attempt each
    try { answers.push(await readRegistryOnce(rd.read, rd.id, v, to, nowMs)); }
    catch (e) { failures.push(e); }
  }
  const evidence = { kind: 'onchain-registry', registry: v.registry, selector: v.selector, readers: answers.map((a) => ({ reader: a.reader, block: a.block, listed: a.listed })) };
  if (failures.length) {
    const worst = FAILURE_ORDER.find((s) => failures.some((f) => f.status === s)) ?? 'UNAVAILABLE';
    const f = new Fail(worst, failures.map((x) => x.message).join('; '));
    f.evidence = evidence;
    throw f;
  }
  const byNumber = new Map();
  for (const a of answers) {
    const prev = byNumber.get(a.block.number);
    if (prev && prev !== a.block.hash) { const f = new Fail('CONTRADICTORY', `readers disagree on the hash of block ${a.block.number}`); f.evidence = evidence; throw f; }
    byNumber.set(a.block.number, a.block.hash);
  }
  if (new Set(answers.map((a) => a.listed)).size !== 1) { const f = new Fail('CONTRADICTORY', 'readers disagree on whether the registry lists this address'); f.evidence = evidence; throw f; }
  return { listed: answers[0].listed, evidence };
}

// ---------- signed allowlist ----------

const defaultFetchDocument = async (url) => {
  const res = await globalThis.fetch(url, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

async function checkAllowlist(v, to, nowMs, deps, tokenContract) {
  const fetchDocument = deps.fetchDocument ?? defaultFetchDocument;
  const subtle = deps.subtle ?? globalThis.crypto?.subtle;
  if (!subtle) throw new Fail('UNAVAILABLE', 'this environment has no WebCrypto to check signatures');
  let key;
  try { key = await subtle.importKey('raw', hexToBytes(v.publicKeyHex), { name: 'Ed25519' }, false, ['verify']); }
  catch { throw new Fail('UNAVAILABLE', 'this browser cannot check Ed25519 signatures'); }

  const docs = [];
  for (const url of v.documentUrls) { // one attempt each, no rotation
    let raw;
    try { raw = await fetchDocument(url); } catch (e) { throw new Fail('UNAVAILABLE', `allowlist copy at ${redactUrl(url)} unavailable: ${e?.message ?? e}`); }
    let doc;
    try { doc = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { throw new Fail('UNTRUSTED', `allowlist copy at ${redactUrl(url)} is not JSON`); }
    docs.push(await authenticateCopy(doc, v, key, subtle, tokenContract, redactUrl(url)));
  }
  // Compare the complete pair, even when all mirrors agree on today's active payload.
  if (new Set(docs.map((d) => d.copy)).size !== 1) throw new Fail('CONTRADICTORY', 'the listed copies of the signed allowlist differ');
  // A fetch can cross a cutover or expiry. Select only after all signature checks complete.
  const checkedMs = (deps.now ?? Date.now)();
  if (!Number.isFinite(checkedMs) || checkedMs < nowMs) throw new Fail('UNCERTAIN', 'allowlist check clock is invalid or moved backwards');
  const d = activeDocument(docs[0].entries, v, checkedMs);
  const listed = d.payload.recipients.includes(to);
  return { listed, checkedMs, evidence: { kind: 'signed-allowlist', issuer: v.issuer, sequence: d.payload.sequence, issuedAt: d.payload.issuedAt, expiresAt: d.payload.expiresAt, documentDigest: keccak256(d.canonical), copies: docs.length, ...d.renewal } };
}

function utcTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)) return NaN;
  const time = Date.parse(value);
  // Date.parse also normalizes some impossible days and 24:00 into the following day.
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19) ? time : NaN;
}

async function authenticateDocument(doc, v, key, subtle, tokenContract, where) {
  if (!doc || typeof doc !== 'object' || doc.format !== ALLOWLIST_FORMAT) throw new Fail('UNTRUSTED', `${where}: not a ${ALLOWLIST_FORMAT} document`);
  const { payload, signature } = doc;
  if (!payload || typeof payload !== 'object' || !signature || typeof signature !== 'object') throw new Fail('UNTRUSTED', `${where}: payload or signature missing`);
  if (signature.alg !== 'Ed25519' || signature.keyId !== v.issuer || typeof signature.value !== 'string' || !/^0x[0-9a-f]{128}$/.test(signature.value)) throw new Fail('UNTRUSTED', `${where}: signature algorithm, key id or encoding is not the configured one`);
  const canonical = canonicalJson(payload);
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, key, hexToBytes(signature.value), utf8(canonical)); } catch { good = false; }
  if (!good) throw new Fail('UNTRUSTED', `${where}: signature does not verify with the configured owner key`);
  if (payload.chainId !== v.chainId) throw new Fail('UNTRUSTED', `${where}: signed for chain ${payload.chainId}, not ${v.chainId}`);
  if (payload.tokenContract !== v.tokenContract || (tokenContract && payload.tokenContract !== tokenContract)) throw new Fail('UNTRUSTED', `${where}: signed for a different token contract`);
  if (payload.issuer !== v.issuer) throw new Fail('UNTRUSTED', `${where}: issuer is not the configured one`);
  if (!Number.isSafeInteger(payload.sequence) || payload.sequence < 0) throw new Fail('UNTRUSTED', `${where}: sequence is malformed`);
  const issued = utcTimestamp(payload.issuedAt); const expires = utcTimestamp(payload.expiresAt);
  if (!Number.isFinite(issued) || !Number.isFinite(expires) || expires <= issued) throw new Fail('UNTRUSTED', `${where}: issuedAt/expiresAt are malformed`);
  if (!Array.isArray(payload.recipients)) throw new Fail('UNTRUSTED', `${where}: recipients is not a list`);
  let prev = '';
  for (const a of payload.recipients) {
    const p = parseAddress(a);
    if (!p.ok || p.address !== a) throw new Fail('UNTRUSTED', `${where}: a listed recipient is malformed or not lowercase`);
    if (a <= prev) throw new Fail('UNTRUSTED', `${where}: recipients must be sorted and unique`);
    prev = a;
  }
  return { payload, canonical, issued, expires };
}

function hasFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field));
}

async function authenticateCopy(doc, v, key, subtle, tokenContract, where) {
  const pair = v.renewal === 'overlap-v1';
  if (pair && (!hasFields(doc, ['format', 'documents']) || doc.format !== RENEWAL_FORMAT ||
      !Array.isArray(doc.documents) || doc.documents.length !== 2)) {
    throw new Fail('UNTRUSTED', `${where}: expected exactly two signed documents in a ${RENEWAL_FORMAT} bundle`);
  }
  const entries = [];
  for (const item of pair ? doc.documents : [doc]) {
    if (pair && (!hasFields(item, ['format', 'payload', 'signature']) ||
        !hasFields(item.signature, ['alg', 'keyId', 'value']) ||
        !hasFields(item.payload, ['chainId', 'tokenContract', 'issuer', 'sequence', 'issuedAt', 'expiresAt', 'recipients']))) {
      throw new Fail('UNTRUSTED', `${where}: unexpected fields in an overlap member`);
    }
    entries.push(await authenticateDocument(item, v, key, subtle, tokenContract, where));
  }
  if (pair) {
    // Ordering is derived only from signed fields. A future or expired member still has
    // to authenticate, and a successor may never leave a gap or end before its predecessor.
    const [first, next] = entries;
    if (next.payload.sequence !== first.payload.sequence + 1 ||
        next.issued <= first.issued || next.issued >= first.expires || next.expires <= first.expires ||
        entries.some((d) => d.expires - d.issued > v.maxDocumentAgeSeconds * 1000)) {
      throw new Fail('UNTRUSTED', `${where}: expected consecutive sequences with increasing, overlapping, age-bounded windows`);
    }
  }
  return { entries, copy: canonicalJson(doc) };
}

function activeDocument(entries, v, nowMs) {
  if (!Number.isFinite(nowMs)) throw new Fail('UNCERTAIN', 'allowlist check requires a valid clock');
  const [first, next] = entries;
  const activation = next && next.issued - FUTURE_SKEW_S * 1000;
  const d = next && nowMs >= activation ? next : first;
  // No fallback or recipient union. Only the selected payload can confer eligibility.
  if (d.payload.sequence < v.minSequence) throw new Fail('STALE', `document: sequence ${d.payload.sequence} is older than the minimum ${v.minSequence}`);
  if (d.issued > nowMs + FUTURE_SKEW_S * 1000) throw new Fail('UNCERTAIN', "document: issued in the future by this computer's clock");
  if (d.expires <= nowMs) throw new Fail('STALE', `document: expired at ${d.payload.expiresAt}`);
  if (nowMs - d.issued > v.maxDocumentAgeSeconds * 1000) throw new Fail('STALE', `document: older than ${v.maxDocumentAgeSeconds} s`);
  const renewal = next && d === first ? { nextActivationAt: new Date(activation).toISOString() } : {};
  return { ...d, renewal };
}

/**
 * Offline check of one signed allowlist document against a config's verification section, for the
 * owner before publishing it (scripts/wallet-tools.js). Same checks as verifyRecipient; no network.
 * Returns { status: 'VALID' | <failure status>, reasons, summary }.
 */
export async function inspectAllowlistDocument({ docText, config, nowMs, subtle = globalThis.crypto?.subtle } = {}) {
  const v = config?.verification;
  const cfg = checkVerificationConfig(v);
  if (!cfg.ok || v.kind !== 'signed-allowlist') return { status: 'NOT_CONFIGURED', reasons: ['The config has no valid signed-allowlist source.', ...cfg.missing, ...cfg.problems] };
  try {
    let key;
    try { key = await subtle.importKey('raw', hexToBytes(v.publicKeyHex), { name: 'Ed25519' }, false, ['verify']); }
    catch { throw new Fail('UNAVAILABLE', 'this environment cannot check Ed25519 signatures'); }
    let doc;
    try { doc = JSON.parse(docText); } catch { throw new Fail('UNTRUSTED', 'document is not JSON'); }
    const { entries } = await authenticateCopy(doc, v, key, subtle, config.token?.contract ?? null, 'document');
    const d = activeDocument(entries, v, nowMs);
    return { status: 'VALID', reasons: [], summary: { chainId: d.payload.chainId, tokenContract: d.payload.tokenContract, issuer: d.payload.issuer, sequence: d.payload.sequence, issuedAt: d.payload.issuedAt, expiresAt: d.payload.expiresAt, recipients: d.payload.recipients.length, documentDigest: keccak256(d.canonical), ...d.renewal } };
  } catch (e) {
    return { status: e instanceof Fail ? e.status : 'UNAVAILABLE', reasons: [e?.message ?? String(e)] };
  }
}
