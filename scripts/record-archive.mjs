// Offline backup only. No plaintext files, paths, row keys, or data in messages.
// Format: magic | random archive ID | length-prefixed authenticated frames.
// Separate metadata and value frames keep the full codec payload limit available.
import {randomBytes} from 'node:crypto';
import {open} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';

const magic = Buffer.from('TMARCH01');
const domain = 'tapemind-offline-archive-v1';
const idSize = 16;
const maxFrame = 4 * 1024 * 1024 + 30;
const valid = value => typeof value === 'string' && value.length > 0;

function scopeSet(scopes) {
  if (!Array.isArray(scopes) || !scopes.length || !scopes.every(valid) ||
      new Set(scopes).size !== scopes.length) throw Error('Invalid archive scopes');
  return [...scopes].sort();
}

async function inventory(store) {
  const {blobs, directories} = await store.list({prefix: ''});
  if (!Array.isArray(blobs) || directories?.length) throw Error('Incomplete inventory');
  const keys = new Map();
  for (const {key, etag} of blobs) {
    if (!valid(key) || keys.has(key)) throw Error('Invalid inventory');
    keys.set(key, etag);
  }
  return keys;
}

export async function writeArchive(file, codec, source, scopes, site = null) {
  const names = scopeSet(scopes);
  const id = randomBytes(idSize);
  const location = id.toString('hex') + '/';
  const handle = await open(file, 'wx', 0o600);
  let index = 0;
  async function frame(value) {
    const payload = codec.encode(domain, location + index++, value);
    if (!payload.length || payload.length > maxFrame) throw Error('Invalid frame size');
    const length = Buffer.alloc(4);
    length.writeUInt32BE(payload.length);
    await handle.writeFile(Buffer.concat([length, payload]));
  }
  try {
    await handle.writeFile(Buffer.concat([magic, id]));
    await frame({scopes: names, site});
    const inventories = new Map();
    let records = 0;
    for (const namespace of names) {
      const store = source(namespace);
      const initial = await inventory(store);
      inventories.set(namespace, initial);
      for (const key of initial.keys()) {
        const row = await store.getWithMetadata(key, {type: 'json'});
        if (!valid(row?.etag) || row.data === undefined ||
            (row.metadata && Object.keys(row.metadata).length)) throw Error('Unsupported source row');
        await frame({namespace, key, etag: row.etag});
        await frame(row.data);
        records++;
      }
    }
    for (const [namespace, initial] of inventories) {
      if (!isDeepStrictEqual(initial, await inventory(source(namespace)))) throw Error('Inventory changed');
    }
    await frame({records});
    await handle.sync();
    return {records};
  } catch {
    // Never overwrite or unlink by pathname. A partial file without an
    // authenticated footer cannot be restored. Retry using a new filename.
    throw Error('Archive write failed');
  } finally {
    await handle.close();
  }
}

async function bytes(handle, offset, size) {
  const buffer = Buffer.alloc(size);
  let done = 0;
  while (done < size) {
    const {bytesRead} = await handle.read(buffer, done, size - done, offset + done);
    if (!bytesRead) throw Error('Truncated archive');
    done += bytesRead;
  }
  return buffer;
}

// Authenticate every frame before exposing even a single record. Index only
// keys, ETags and offsets. Each subsequent payload read rechecks its own tag
// against the original archive ID and position, even if the file was replaced.
export async function readArchive(file, codec, scopes, site = null) {
  const names = scopeSet(scopes);
  const stores = new Map(names.map(name => [name, new Map()]));
  const handle = await open(file, 'r');
  let index = 0, offset = magic.length + idSize;
  async function frame(location) {
    const length = (await bytes(handle, offset, 4)).readUInt32BE();
    if (!length || length > maxFrame) throw Error('Invalid archive length');
    offset += 4;
    const key = location + index++;
    const value = codec.decode(domain, key, await bytes(handle, offset, length));
    const pointer = {key, offset, length};
    offset += length;
    return {value, pointer};
  }
  try {
    const header = await bytes(handle, 0, offset);
    if (!header.subarray(0, magic.length).equals(magic)) throw Error('Invalid archive');
    const location = header.subarray(magic.length).toString('hex') + '/';
    if (!isDeepStrictEqual((await frame(location)).value, {scopes: names, site})) throw Error('Scope mismatch');
    let records = 0;
    for (;;) {
      const {value} = await frame(location);
      if (isDeepStrictEqual(value, {records})) break;
      const {namespace, key, etag} = value;
      const rows = stores.get(namespace);
      if (!rows || !valid(key) || !valid(etag) || rows.has(key)) throw Error('Invalid archive record');
      const {pointer} = await frame(location);
      rows.set(key, {etag, pointer});
      records++;
    }
    if (offset !== (await handle.stat()).size) throw Error('Unexpected trailing data');
  } catch {
    throw Error('Archive verification failed');
  } finally {
    await handle.close();
  }
  return namespace => {
    const rows = stores.get(namespace);
    if (!rows) throw Error('Unknown archive scope');
    return {
      async list({prefix = ''} = {}) {
        const blobs = [];
        for (const [key, row] of rows) if (key.startsWith(prefix)) blobs.push({key, etag: row.etag});
        return {blobs};
      },
      async getWithMetadata(key) {
        const row = rows.get(key);
        if (!row) return null;
        const reader = await open(file, 'r');
        try {
          const {pointer, etag} = row;
          const payload = await bytes(reader, pointer.offset, pointer.length);
          return {data: codec.decode(domain, pointer.key, payload), etag};
        } catch {
          throw Error('Archive read failed');
        } finally {
          await reader.close();
        }
      }
    };
  };
}
