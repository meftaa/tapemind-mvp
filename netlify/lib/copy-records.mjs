import {isDeepStrictEqual} from 'node:util';

// Provider errors can include URLs, keys, or row contents. Only surface the
// operation and preserve no underlying exception in operator-visible errors.
async function call(operation, run) {
  try {
    return await run();
  } catch {
    throw Error('Migration ' + operation + ' failed');
  }
}

async function inventory(store) {
  // Netlify Blobs collects all pages by default. Do not request directories.
  const result = await call('list', () => store.list({prefix: ''}));
  if (!Array.isArray(result?.blobs) || result.directories?.length) throw Error('Incomplete inventory');
  const keys = new Map();
  for (const row of result.blobs) {
    if (typeof row?.key !== 'string' || !row.key || keys.has(row.key)) throw Error('Invalid inventory');
    keys.set(row.key, row.etag);
  }
  return keys;
}

async function read(store, key) {
  const row = await call('read', () => store.getWithMetadata(key, {type: 'json'}));
  if (!row || typeof row.etag !== 'string' || !row.etag || row.data === undefined) {
    throw Error('Missing record or revision');
  }
  // TapeMind stores JSON payloads only. Never silently discard new metadata.
  if (row.metadata && Object.keys(row.metadata).length) throw Error('Unsupported record metadata');
  return row;
}

function compare(source, target) {
  if (!isDeepStrictEqual(source.data, target.data)) throw Error('Target content mismatch');
}

// Run against strongly consistent stores with writers drained and suspended.
// The two stores cannot provide an atomic snapshot. Keep the source untouched,
// retain only keys and revisions in memory, and check every payload again.
export async function copyRecords(source, target, {apply = false} = {}) {
  if (typeof apply !== 'boolean' || source === target) throw Error('Invalid migration arguments');
  const initial = await inventory(source);
  const existing = await inventory(target);
  for (const key of existing.keys()) {
    if (!initial.has(key)) throw Error('Unexpected target record');
  }

  const revisions = new Map();
  let bytes = 0;
  // Finish preflight for the entire namespace before inserting anything.
  for (const key of initial.keys()) {
    const row = await read(source, key);
    revisions.set(key, row.etag);
    bytes += Buffer.byteLength(JSON.stringify(row.data));
    if (existing.has(key)) compare(row, await read(target, key));
  }

  async function unchanged(key) {
    const row = await read(source, key);
    if (row.etag !== revisions.get(key)) throw Error('Source revision changed');
    return row;
  }

  let copied = 0;
  if (apply) {
    for (const key of initial.keys()) {
      if (existing.has(key)) continue;
      const row = await unchanged(key);
      const result = await call('write', () => target.setJSON(key, row.data, {onlyIfNew: true}));
      if (result?.modified !== true) throw Error('Concurrent target write');
      copied++;
    }
  }

  // Independently read back all rows, including ones from a prior attempt.
  const verifiedRevisions = new Map();
  for (const key of initial.keys()) {
    const row = await unchanged(key);
    if (apply || existing.has(key)) {
      const actual = await read(target, key);
      compare(row, actual);
      verifiedRevisions.set(key, actual.etag);
    }
  }
  const final = await inventory(target);
  const verified = verifiedRevisions.size;
  if (final.size !== verified) throw Error('Target inventory changed');
  for (const [key, etag] of final) {
    if (!verifiedRevisions.has(key) || (etag && verifiedRevisions.get(key) !== etag)) {
      throw Error('Target inventory changed');
    }
  }
  if (!isDeepStrictEqual(initial, await inventory(source))) throw Error('Source inventory changed');
  return {source: initial.size, existing: existing.size, copied, missing: initial.size - verified, verified, bytes};
}
