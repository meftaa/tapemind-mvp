// Tiny, strict ABI helpers for the handful of read-only calls TapeMind makes.
// Decoders reject anything that does not have exactly the expected shape.

import { bytesToHex, hexToBytes } from './hex.js';

export class MalformedDataError extends Error {
  constructor(message) { super(message); this.name = 'MalformedDataError'; }
}

const WORD = 32;

export const encUint = (n) => BigInt(n).toString(16).padStart(64, '0');
export const encAddress = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');

/** ABI tail for a dynamic `bytes` value (length word + right-padded data), as hex without 0x. */
export function encBytesTail(bytes) {
  const data = bytesToHex(bytes, false);
  const padded = data.padEnd(Math.ceil(bytes.length / WORD) * 64, '0');
  return encUint(bytes.length) + padded;
}

/** Calldata: selector + head/tail encoding of (uint256..., bytes...) where all static args come first. */
export function encodeCall(selector, staticWords, dynamicBytes = []) {
  const head = staticWords.map(encUint);
  const tails = [];
  let offset = (staticWords.length + dynamicBytes.length) * WORD;
  for (const b of dynamicBytes) {
    head.push(encUint(offset));
    const t = encBytesTail(b);
    tails.push(t);
    offset += t.length / 2;
  }
  return selector + head.join('') + tails.join('');
}

function toBytes(hex) {
  try { return hexToBytes(hex); } catch (e) { throw new MalformedDataError('return data is not hex: ' + e.message); }
}

function readWord(b, i) {
  if ((i + 1) * WORD > b.length) throw new MalformedDataError('return data too short');
  let v = 0n;
  for (let k = i * WORD; k < (i + 1) * WORD; k++) v = (v << 8n) | BigInt(b[k]);
  return v;
}

export function decodeUint(hex, { maxBits = 256 } = {}) {
  const b = toBytes(hex);
  if (b.length !== WORD) throw new MalformedDataError(`expected 32 bytes, got ${b.length}`);
  const v = readWord(b, 0);
  if (v >> BigInt(maxBits)) throw new MalformedDataError(`value does not fit in uint${maxBits}`);
  return v;
}

export function decodeBool(hex) {
  const v = decodeUint(hex);
  if (v > 1n) throw new MalformedDataError('bool word is neither 0 nor 1');
  return v === 1n;
}

export function decodeAddress(hex) {
  const v = decodeUint(hex, { maxBits: 160 });
  return '0x' + v.toString(16).padStart(40, '0');
}

/** Decode a return tuple of N static words, each checked to fit `bits`. */
export function decodeWords(hex, n, bits = 256) {
  const b = toBytes(hex);
  if (b.length !== n * WORD) throw new MalformedDataError(`expected ${n * WORD} bytes, got ${b.length}`);
  return Array.from({ length: n }, (_, i) => {
    const v = readWord(b, i);
    if (v >> BigInt(bits)) throw new MalformedDataError(`word ${i} does not fit in uint${bits}`);
    return v;
  });
}

function readDynBytes(b, headIndex, maxLen) {
  const off = readWord(b, headIndex);
  if (off % 32n !== 0n || off > BigInt(b.length - WORD)) throw new MalformedDataError('bad offset for dynamic bytes');
  const o = Number(off);
  const len = readWord(b, o / WORD);
  if (len > BigInt(maxLen)) throw new MalformedDataError(`dynamic bytes longer than limit ${maxLen}`);
  const L = Number(len);
  const start = o + WORD;
  const end = start + L;
  const paddedEnd = start + Math.ceil(L / WORD) * WORD;
  if (paddedEnd > b.length) throw new MalformedDataError('dynamic bytes run past end of return data');
  for (let k = end; k < paddedEnd; k++) if (b[k] !== 0) throw new MalformedDataError('non-zero padding after dynamic bytes');
  return { value: b.slice(start, end), paddedEnd };
}

/** Decode a single `bytes` return value. */
export function decodeBytes(hex, { maxLen = 4 * 1024 * 1024 } = {}) {
  const b = toBytes(hex);
  const { value, paddedEnd } = readDynBytes(b, 0, maxLen);
  if (paddedEnd !== b.length) throw new MalformedDataError('unexpected trailing return data');
  return value;
}

/** Decode a `(bytes, bytes)` return value. */
export function decodeBytesPair(hex, { maxLen = 1024 * 1024 } = {}) {
  const b = toBytes(hex);
  return [readDynBytes(b, 0, maxLen).value, readDynBytes(b, 1, maxLen).value];
}

/** Decode a `string` return value (same layout as bytes). */
export function decodeString(hex, { maxLen = 1024 } = {}) {
  return new TextDecoder('utf-8', { fatal: false }).decode(decodeBytes(hex, { maxLen }));
}

/** If revert data is Error(string), return the message; else null. */
export function decodeRevertReason(data) {
  if (typeof data !== 'string' || !data.startsWith('0x08c379a0')) return null;
  try { return decodeString('0x' + data.slice(10), { maxLen: 1024 }); } catch { return null; }
}

// Encoders used by the mock node (fixtures only).
export function encodeBytesReturn(bytes) { return '0x' + encUint(32) + encBytesTail(bytes); }
export function encodeBytesPairReturn(a, b) {
  const ta = encBytesTail(a);
  return '0x' + encUint(64) + encUint(64 + ta.length / 2) + ta + encBytesTail(b);
}
export function encodeStringReturn(s) { return encodeBytesReturn(new TextEncoder().encode(s)); }
export function encodeWordsReturn(words) { return '0x' + words.map(encUint).join(''); }
export function encodeRevert(reason) { return '0x08c379a0' + encodeStringReturn(reason).slice(2); }
