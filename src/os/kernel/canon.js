// Canonical JSON and SHA-256 helpers for the TapeMind OS sandbox runtime. Synchronous, no network.
import { createHash } from 'node:crypto';

/** Canonical JSON: object keys sorted, no insignificant whitespace. undefined values are dropped. */
export function canon(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'bigint') return JSON.stringify(value.toString());
    if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('canon: non-finite number');
    return JSON.stringify(value);
  }
  if (value instanceof Uint8Array) return JSON.stringify(Buffer.from(value).toString('hex'));
  if (Array.isArray(value)) return '[' + value.map((v) => (v === undefined ? 'null' : canon(v))).join(',') + ']';
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canon(value[k])).join(',') + '}';
}

export function sha256(data) {
  return '0x' + createHash('sha256').update(typeof data === 'string' ? data : Buffer.from(data)).digest('hex');
}

export const hashOf = (value) => sha256(canon(value));

/** Deep-freeze a plain JSON value (used for manifests and fixture records). */
export function deepFreeze(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) deepFreeze(v[k]); }
  return v;
}

/** JSON round-trip clone: drops functions, refuses non-JSON values. */
export function clone(v) { return v === undefined ? undefined : JSON.parse(canon(v)); }

/** Deterministic PRNG (mulberry32) for sandbox simulations. Not for security. */
export function prng(seed) {
  let a = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
