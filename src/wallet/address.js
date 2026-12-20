// Strict EVM address handling for the wallet feature (src/wallet/).
// Pure functions: no network, no wallet, no clock.
//
// An address is accepted only as "0x" followed by exactly 40 hex digits, with no surrounding
// whitespace. Mixed-case input must carry a valid EIP-55 checksum; all-lowercase or all-uppercase
// input has no checksum to check and is accepted as written. The zero address is refused.
// Format checks say nothing about who controls an address: they never make a recipient "verified".

import { keccak256 } from '../core/keccak.js';

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

export class AddressError extends Error {
  constructor(message, code) { super(message); this.name = 'AddressError'; this.code = code; }
}

/** EIP-55 mixed-case checksum form of a lowercase 0x address. */
export function toChecksumAddress(lower) {
  const hex = lower.slice(2).toLowerCase();
  const hash = keccak256(hex).slice(2);
  let out = '0x';
  for (let i = 0; i < 40; i++) out += parseInt(hash[i], 16) >= 8 ? hex[i].toUpperCase() : hex[i];
  return out;
}

/**
 * Parse an address. Returns { ok: true, address (lowercase), checksum } or
 * { ok: false, code, message }. Never throws for bad input.
 */
export function parseAddress(input) {
  if (typeof input !== 'string') return { ok: false, code: 'NOT_A_STRING', message: 'Address must be text.' };
  if (input !== input.trim()) return { ok: false, code: 'WHITESPACE', message: 'Address has spaces or line breaks around it.' };
  if (!ADDR_RE.test(input)) return { ok: false, code: 'FORMAT', message: 'Address must be 0x followed by exactly 40 hexadecimal digits.' };
  const body = input.slice(2);
  const lower = '0x' + body.toLowerCase();
  if (lower === ZERO_ADDRESS) return { ok: false, code: 'ZERO_ADDRESS', message: 'The zero address cannot receive a transfer.' };
  const mixed = body !== body.toLowerCase() && body !== body.toUpperCase();
  const checksum = toChecksumAddress(lower);
  if (mixed && input !== checksum) return { ok: false, code: 'BAD_CHECKSUM', message: 'Mixed-case address has an invalid EIP-55 checksum (possible typo).' };
  return { ok: true, address: lower, checksum };
}

/** Like parseAddress but throws AddressError. */
export function requireAddress(input, what = 'address') {
  const r = parseAddress(input);
  if (!r.ok) throw new AddressError(`${what}: ${r.message}`, r.code);
  return r.address;
}

/** Short display form, e.g. 0xAbC1…9fE2 (checksum case). Display only; never used for matching. */
export function shortAddress(lower) {
  const c = toChecksumAddress(lower);
  return `${c.slice(0, 6)}…${c.slice(-4)}`;
}

/** Strict chain ID: a positive safe integer, from a number or a 0x quantity string. */
export function parseChainId(v) {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v > 0 ? v : null;
  if (typeof v !== 'string' || !/^0x[0-9a-fA-F]{1,13}$/.test(v)) return null;
  const n = parseInt(v, 16);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
