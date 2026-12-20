// Offline builders for the owner's signed recipient allowlist (src/wallet/). Pure functions, no
// network, no key. Used by scripts/wallet-tools.js (allowlist-new, allowlist-assemble) and tested
// offline. The owner generates the Ed25519 key and signs on their own machine with their own tool;
// TapeMind only lays out the bytes to sign and puts the finished signature into the document.
//
// What the allowlist proves: only that the owner listed this exact address for this exact chain and
// token contract, in a list that is still inside its validity window. It is not identity, KYC or a
// statement that the recipient is trustworthy.

import { canonicalJson } from '../core/hex.js';
import { parseAddress } from './address.js';
import { ALLOWLIST_FORMAT } from './verification.js';
import { isRefusedMainnet, isKnownBemContract, isAcceptedTestChain } from './config.js';

const isInt = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
const isoZ = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(v) && Number.isFinite(Date.parse(v));

/**
 * Build the payload the owner signs from a spec the owner writes.
 * spec = { chainId, tokenContract, issuer, sequence, issuedAt, expiresAt, recipients: [addresses] }
 * Recipients may be given in any case; mixed case must carry a valid EIP-55 checksum. They are
 * lowercased, sorted and de-duplicated (duplicates are reported, not silently dropped).
 * Returns { ok, payload, bytes, problems, notes }. bytes is the exact canonical JSON to sign.
 */
export function buildAllowlistPayload(spec) {
  const problems = []; const notes = [];
  if (!spec || typeof spec !== 'object') return { ok: false, payload: null, bytes: null, problems: ['spec must be a JSON object'], notes };
  const known = new Set(['chainId', 'tokenContract', 'issuer', 'sequence', 'issuedAt', 'expiresAt', 'recipients']);
  for (const k of Object.keys(spec)) if (!known.has(k)) problems.push(`unknown field "${k}"`);
  if (!isInt(spec.chainId, 1, Number.MAX_SAFE_INTEGER)) problems.push('chainId must be a positive integer (the test network chain ID)');
  else if (isRefusedMainnet(spec.chainId)) problems.push(`chain ${spec.chainId} is a refused mainnet chain; this allowlist is for an owner-declared test network only`);
  else if (!isAcceptedTestChain(spec.chainId)) problems.push(`chain ${spec.chainId} is not an accepted test network (BSC Testnet, chain 97)`);
  const token = parseAddress(spec.tokenContract);
  if (!token.ok) problems.push(`tokenContract: ${token.message}`);
  else if (isKnownBemContract(token.address)) problems.push('tokenContract is a known BEM contract; the testnet allowlist must name the owner-deployed test token, not BEM');
  if (typeof spec.issuer !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(spec.issuer)) problems.push('issuer must be a key id of 1..64 letters, digits, dot, dash or underscore (the same value goes in verification.issuer)');
  if (!isInt(spec.sequence, 0, Number.MAX_SAFE_INTEGER)) problems.push('sequence must be a whole number >= 0 (raise it for every new list)');
  if (!isoZ(spec.issuedAt)) problems.push('issuedAt must be an ISO time ending in Z, e.g. 2026-12-20T06:00:00Z');
  if (!isoZ(spec.expiresAt)) problems.push('expiresAt must be an ISO time ending in Z');
  if (isoZ(spec.issuedAt) && isoZ(spec.expiresAt) && Date.parse(spec.expiresAt) <= Date.parse(spec.issuedAt)) problems.push('expiresAt must be later than issuedAt');
  const recipients = [];
  if (!Array.isArray(spec.recipients) || spec.recipients.length === 0) problems.push('recipients must be a non-empty list of addresses');
  else {
    const seen = new Set();
    spec.recipients.forEach((a, i) => {
      const r = parseAddress(a);
      if (!r.ok) { problems.push(`recipients[${i}]: ${r.message}`); return; }
      if (seen.has(r.address)) { notes.push(`recipients[${i}] repeats ${r.address}; listed once`); return; }
      if (token.ok && r.address === token.address) { problems.push(`recipients[${i}] is the token contract itself`); return; }
      seen.add(r.address); recipients.push(r.address);
    });
    recipients.sort();
  }
  if (problems.length) return { ok: false, payload: null, bytes: null, problems, notes };
  const payload = { chainId: spec.chainId, tokenContract: token.address, issuer: spec.issuer, sequence: spec.sequence, issuedAt: spec.issuedAt, expiresAt: spec.expiresAt, recipients };
  return { ok: true, payload, bytes: canonicalJson(payload), problems, notes };
}

/**
 * Put the owner's finished signature into an allowlist document.
 * @param {object} payload    the payload exactly as built (it is re-checked by buildAllowlistPayload)
 * @param {Uint8Array} signature  the 64-byte Ed25519 signature the owner's own tool wrote
 * Returns { ok, document, problems }. The signature itself is checked by check-allowlist / the
 * optional public-key check in scripts/wallet-tools.js, not here.
 */
export function assembleAllowlistDocument(payload, signature) {
  const rebuilt = buildAllowlistPayload(payload);
  if (!rebuilt.ok) return { ok: false, document: null, problems: rebuilt.problems };
  if (canonicalJson(rebuilt.payload) !== canonicalJson(payload)) return { ok: false, document: null, problems: ['payload is not in canonical form (lowercase, sorted, unique recipients); rebuild it with allowlist-new and sign the new bytes'] };
  if (!(signature instanceof Uint8Array) || signature.length !== 64) return { ok: false, document: null, problems: [`an Ed25519 signature is 64 bytes; got ${signature?.length ?? 'none'}`] };
  const value = '0x' + Array.from(signature, (b) => b.toString(16).padStart(2, '0')).join('');
  return { ok: true, problems: [], document: { format: ALLOWLIST_FORMAT, payload: rebuilt.payload, signature: { alg: 'Ed25519', keyId: rebuilt.payload.issuer, value } } };
}
