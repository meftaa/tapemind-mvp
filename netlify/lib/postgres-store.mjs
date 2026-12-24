import {randomUUID} from 'node:crypto';

const namespaces = new Set(['tm-account-v1', 'tm-auth-v1', 'tm-exchange-v1', 'tm-migration-v1']);
const pageSize = 500;
function validateKey(key) {
  if (typeof key !== 'string' || !key || key.includes('\0') || Buffer.byteLength(key) > 1024) {
    throw Error('Invalid record key');
  }
}

// Server-only JSON subset of the TapeMind Blobs interface. Use one conditional
// statement per mutation. A fresh random ETag prevents stale updates even after
// deletion and recreation of the same key.
export function postgresStore(sql, codec, namespace) {
  if (!namespaces.has(namespace)) throw Error('Unknown store');
  async function getWithMetadata(key) {
    validateKey(key);
    const [row] = await sql`
      select payload, etag from tapemind_private.records
      where namespace = ${namespace} and record_key = ${key}`;
    return row ? {data: codec.decode(namespace, key, row.payload), etag: row.etag} : null;
  }

  async function setJSON(key, data, options = {}) {
    validateKey(key);
    const conditional = Object.hasOwn(options, 'onlyIfMatch');
    if (conditional && (options.onlyIfNew || typeof options.onlyIfMatch !== 'string' || !options.onlyIfMatch)) {
      throw Error('Invalid record write condition');
    }
    const etag = randomUUID();
    const payload = codec.encode(namespace, key, data);
    let result;
    if (conditional) {
      result = await sql`
        update tapemind_private.records set payload = ${payload}, etag = ${etag}
        where namespace = ${namespace} and record_key = ${key} and etag = ${options.onlyIfMatch}
        returning etag`;
    } else if (options.onlyIfNew) {
      result = await sql`
        insert into tapemind_private.records (namespace, record_key, payload, etag)
        values (${namespace}, ${key}, ${payload}, ${etag})
        on conflict (namespace, record_key) do nothing returning etag`;
    } else {
      result = await sql`
        insert into tapemind_private.records (namespace, record_key, payload, etag)
        values (${namespace}, ${key}, ${payload}, ${etag})
        on conflict (namespace, record_key) do update
          set payload = excluded.payload, etag = excluded.etag returning etag`;
    }
    return result.length ? {modified: true, etag} : {modified: false};
  }

  return {
    getWithMetadata,
    async get(key) {
      return (await getWithMetadata(key))?.data ?? null;
    },
    setJSON,
    async delete(key) {
      validateKey(key);
      await sql`delete from tapemind_private.records where namespace = ${namespace} and record_key = ${key}`;
    },
    async list({prefix = ''} = {}) {
      if (prefix !== '') validateKey(prefix);
      const blobs = [];
      let cursor = '';
      for (;;) {
        const page = await sql`
          select record_key as key, etag from tapemind_private.records
          where namespace = ${namespace} and record_key > ${cursor}
            and starts_with(record_key, ${prefix})
          order by record_key limit ${pageSize}`;
        blobs.push(...page);
        if (page.length < pageSize) return {blobs};
        cursor = page.at(-1).key;
      }
    }
  };
}
