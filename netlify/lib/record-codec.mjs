// Server-only record format: version | compression | 96-bit IV | ciphertext | 128-bit tag.
// The storage location is authenticated, so moving ciphertext to another row fails.
import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {brotliCompressSync, brotliDecompressSync, constants} from 'node:zlib';

const version = 1;
const maxBytes = 4 * 1024 * 1024; // Includes headroom over the 512,000-character workspace limit.
const overhead = 2 + 12 + 16;

function context(namespace, key, compression) {
  if (typeof namespace !== 'string' || !namespace || typeof key !== 'string' || !key) {
    throw Error('Invalid storage location');
  }
  return Buffer.from(JSON.stringify(['tapemind-record', version, compression, namespace, key]));
}

export function createCodec(base64Key) {
  if (typeof base64Key !== 'string' || base64Key.length !== 44) throw Error('Invalid storage key');
  const secret = Buffer.from(base64Key, 'base64');
  if (secret.length !== 32 || secret.toString('base64') !== base64Key) throw Error('Invalid storage key');

  function encode(namespace, key, value) {
    const json = JSON.stringify(value);
    if (!json || Buffer.byteLength(json) > maxBytes) throw Error('Invalid or oversized record');
    // Refuse conversions that would silently drop properties or replace values.
    if (!isDeepStrictEqual(JSON.parse(json), value)) throw Error('Lossy JSON conversion');
    const raw = Buffer.from(json);
    const compressed = brotliCompressSync(raw, {params: {[constants.BROTLI_PARAM_QUALITY]: 4}});
    const mode = compressed.length < raw.length ? 1 : 0;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secret, iv, {authTagLength: 16});
    cipher.setAAD(context(namespace, key, mode));
    const body = cipher.update(mode ? compressed : raw);
    return Buffer.concat([Buffer.from([version, mode]), iv, body, cipher.final(), cipher.getAuthTag()]);
  }

  function decode(namespace, key, bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length <= overhead || bytes.length > maxBytes + overhead ||
        bytes[0] !== version || bytes[1] > 1) throw Error('Invalid stored record');
    const decipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(2, 14), {authTagLength: 16});
    decipher.setAAD(context(namespace, key, bytes[1]));
    decipher.setAuthTag(bytes.subarray(-16));
    // Authenticate before handing any bytes to Brotli or the JSON parser.
    const body = Buffer.concat([decipher.update(bytes.subarray(14, -16)), decipher.final()]);
    const raw = bytes[1] ? brotliDecompressSync(body, {maxOutputLength: maxBytes}) : body;
    return JSON.parse(raw.toString('utf8'));
  }

  return {encode, decode};
}
