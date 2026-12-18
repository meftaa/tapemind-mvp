// Byte, hex, hashing and canonical-JSON helpers. Works in browsers and Node >= 20.

export class InputError extends Error {
  constructor(message) { super(message); this.name = 'InputError'; }
}

const HEX_RE = /^0x[0-9a-fA-F]*$/;

export function isHex(s) { return typeof s === 'string' && HEX_RE.test(s); }

export function strip0x(s) { return s.startsWith('0x') || s.startsWith('0X') ? s.slice(2) : s; }

/** Strict hex -> bytes. Accepts optional 0x prefix, requires an even number of hex digits. */
export function hexToBytes(hex, { maxBytes = 16 * 1024 * 1024 } = {}) {
  if (typeof hex !== 'string') throw new InputError('expected a hex string');
  const h = strip0x(hex.trim());
  if (!/^[0-9a-fA-F]*$/.test(h)) throw new InputError('not a hex string');
  if (h.length % 2) throw new InputError('hex string has an odd number of digits');
  if (h.length / 2 > maxBytes) throw new InputError(`hex data larger than ${maxBytes} bytes`);
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

export function bytesToHex(bytes, prefix = true) {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return prefix ? '0x' + s : s;
}

export function utf8(s) { return new TextEncoder().encode(s); }

/** SHA-256 as 0x-prefixed hex (WebCrypto, available in browsers and Node >= 20). */
export async function sha256Hex(data) {
  const bytes = typeof data === 'string' ? utf8(data) : data;
  const d = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return bytesToHex(new Uint8Array(d));
}

/** Deterministic JSON: object keys sorted, no whitespace. Used for spec and report hashes. */
export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new InputError('non-finite number in canonical JSON');
    if (typeof value === 'bigint') return JSON.stringify(value.toString());
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
}

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
export function normalizeAddress(a) {
  if (typeof a !== 'string' || !ADDR_RE.test(a.trim())) throw new InputError('address must be 0x followed by 40 hex digits');
  return a.trim().toLowerCase();
}

/** Parse a non-negative integer id (decimal string or number) within [min, max]. */
export function parseUint(v, { name = 'value', min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const s = typeof v === 'number' ? String(v) : String(v ?? '').trim();
  if (!/^[0-9]+$/.test(s)) throw new InputError(`${name} must be a whole number`);
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new InputError(`${name} must be between ${min} and ${max}`);
  return n;
}

export function toQuantity(n) { return '0x' + BigInt(n).toString(16); }

/** Remove credentials and query strings from a URL before it is stored in a report or shown. */
export function redactUrl(url) {
  try {
    const u = new URL(url);
    const hadSecret = Boolean(u.username || u.password || u.search);
    u.username = ''; u.password = ''; u.search = ''; u.hash = '';
    return u.toString().replace(/\/$/, '') + (hadSecret ? ' (credentials/query removed)' : '');
  } catch { return '(invalid url)'; }
}
