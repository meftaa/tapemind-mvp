import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import test from 'node:test';
import postgres from 'postgres';
import {postgresStore} from '../netlify/lib/postgres-store.mjs';
import {createCodec} from '../netlify/lib/record-codec.mjs';

const codec = createCodec(randomBytes(32).toString('base64'));
const namespace = 'tm-account-v1';

test('invalid PostgreSQL stores, keys and conditional writes fail before any query', async () => {
  let calls = 0;
  const sql = () => { calls++; return []; };
  assert.throws(() => postgresStore(sql, codec, 'other'));
  const store = postgresStore(sql, codec, namespace);
  for (const key of ['', null, 'broken\0key', '中'.repeat(342)]) {
    await assert.rejects(store.get(key));
    await assert.rejects(store.setJSON(key, {}));
    await assert.rejects(store.delete(key));
  }
  for (const options of [{onlyIfMatch: null}, {onlyIfMatch: ''}, {onlyIfNew: true, onlyIfMatch: randomUUID()}]) {
    await assert.rejects(store.setJSON('key', {}, options));
  }
  assert.equal(calls, 0);
});

test('listing reads past a full page and uses a literal prefix and a strict cursor', async () => {
  const keys = Array.from({length: 503}, (_, i) => 'a_%/' + String(i).padStart(4, '0'));
  const cursors = [];
  const store = postgresStore((parts, name, cursor, prefix, size) => {
    assert.equal(name, namespace);
    assert.equal(prefix, 'a_%/');
    cursors.push(cursor);
    return keys.filter(key => key > cursor).slice(0, size).map(key => ({key}));
  }, codec, namespace);
  const {blobs} = await store.list({prefix:'a_%/'});
  assert.deepEqual(blobs.map(row => row.key), keys);
  assert.deepEqual(cursors, ['', keys[499]]);
});

// Run only on a pre-bootstrapped, disposable loopback PostgreSQL instance.
const url = process.env.TAPEMIND_PG_TEST_URL;
test('PostgreSQL app role enforces atomic claims, stale ETags and isolated encrypted namespaces', {skip: !url}, async t => {
  const target = new URL(url);
  assert.equal(target.hostname, '127.0.0.1');
  assert.equal(target.username, 'tapemind_app');
  assert.equal(target.search, '');
  const sql = postgres(url, {max: 6, prepare: false});
  t.after(() => sql.end());
  const [grants] = await sql`
    select current_user as role, row_security_active('tapemind_private.records') as rls,
      has_table_privilege('tapemind_private.records', 'TRUNCATE') as truncate,
      has_schema_privilege('tapemind_private', 'CREATE') as ddl`;
  assert.deepEqual({...grants}, {role:'tapemind_app',rls:true,truncate:false,ddl:false});
  const accounts = postgresStore(sql, codec, namespace);
  const auth = postgresStore(sql, codec, 'tm-auth-v1');
  const prefix = 'qa/' + randomUUID() + '/';
  const key = prefix + "user_%'/中国";
  const suffix = prefix + 'userAAA';
  try {
    assert.equal(await accounts.get(key), null);
    const claims = await Promise.all(Array.from({length: 20}, (_, i) =>
      accounts.setJSON(key, {i}, {onlyIfNew: true})));
    assert.equal(claims.filter(result => result.modified).length, 1);
    const winner = claims.findIndex(result => result.modified);
    const initial = await accounts.getWithMetadata(key);
    assert.deepEqual(initial, {data:{i:winner},etag:claims[winner].etag});
    const updates = await Promise.all(Array.from({length: 20}, (_, i) =>
      accounts.setJSON(key, {i}, {onlyIfMatch: initial.etag})));
    assert.equal(updates.filter(result => result.modified).length, 1);
    const current = await accounts.getWithMetadata(key);
    assert.notEqual(current.etag, initial.etag);
    assert.equal(current.data.i, updates.findIndex(result => result.modified));
    assert.equal(await auth.get(key), null);
    await auth.setJSON(key, {name:'শুভ'});
    await auth.setJSON(key, {name:'secret-name-123'});
    assert.deepEqual(await auth.get(key), {name:'secret-name-123'});
    const [row] = await sql`select payload from tapemind_private.records
      where namespace='tm-auth-v1' and record_key=${key}`;
    assert.equal(row.payload.includes('secret-name-123'), false);
    await accounts.setJSON(suffix, {count: 2});
    const list = await accounts.list({prefix:prefix + 'user_%'});
    assert.deepEqual(list.blobs.map(row => row.key), [key]);
    await accounts.delete(key);
    assert.equal((await accounts.setJSON(key, {}, {onlyIfMatch:current.etag})).modified, false);
    await accounts.setJSON(key, current.data, {onlyIfNew:true});
    assert.equal((await accounts.setJSON(key, {}, {onlyIfMatch:current.etag})).modified, false);
  } finally {
    await Promise.all([auth.delete(key), accounts.delete(key), accounts.delete(suffix)]);
  }
});
