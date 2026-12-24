import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCodec} from '../netlify/lib/record-codec.mjs';
import {copyRecords} from '../netlify/lib/copy-records.mjs';
import {writeArchive, readArchive} from '../scripts/record-archive.mjs';

const scopes = ['tm-auth-v1', 'tm-account-v1', 'empty'];
const makeCodec = () => createCodec(randomBytes(32).toString('base64'));
function fixture(initial = {}) {
  const rows = new Map(Object.entries(initial));
  return {
    rows,
    list: () => ({blobs: [...rows].map(([key, {etag}]) => ({key, etag}))}),
    getWithMetadata: key => rows.get(key) ?? null,
    setJSON(key, data, options) {
      assert.deepEqual(options, {onlyIfNew: true});
      if (rows.has(key)) return {modified: false};
      rows.set(key, {data, etag: 'restored'});
      return {modified: true};
    }
  };
}

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'tapemind-archive-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const file = join(dir, 'backup');
  const codec = makeCodec();
  const stores = new Map([
    [scopes[0], fixture({'sensitive-key': {etag: 'secret-etag', data: {email: 'person@example.org'}}})],
    [scopes[1], fixture({'sensitive-key': {etag: 'rev2', data: {projects: ['电路', 'ডিজাইন']}}})],
    [scopes[2], fixture()]
  ]);
  return {file, codec, source: name => stores.get(name)};
}

test('encrypted archive is private, exclusive, preserves original ETags and restores via copyRecords', async t => {
  const {file, codec, source} = await setup(t);
  assert.deepEqual(await writeArchive(file, codec, source, scopes), {records: 2});
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);
  const raw = await readFile(file);
  for (const text of ['sensitive-key', 'secret-etag', 'person@example.org', ...scopes]) {
    assert.equal(raw.includes(text), false);
  }
  await assert.rejects(writeArchive(file, codec, source, scopes), {code: 'EEXIST'});
  assert.deepEqual(await readFile(file), raw);

  const archive = await readArchive(file, codec, [...scopes].reverse());
  assert.throws(() => archive('missing'));
  for (const name of scopes) {
    const store = archive(name);
    assert.equal(store.setJSON, undefined);
    assert.equal(await store.getWithMetadata('absent'), null);
    assert.deepEqual(await store.list(), source(name).list());
    const target = fixture();
    const result = await copyRecords(store, target, {apply: true});
    assert.equal(result.verified, source(name).rows.size);
    for (const [key, row] of source(name).rows) {
      assert.deepEqual(await store.getWithMetadata(key), row);
      assert.deepEqual(target.rows.get(key).data, row.data);
    }
  }
});

test('full validation rejects wrong scope, wrong key, corruption, reordered frames, truncation and trailing data', async t => {
  const {file, codec, source} = await setup(t);
  await writeArchive(file, codec, source, scopes);
  await assert.rejects(readArchive(file, makeCodec(), scopes));
  await assert.rejects(readArchive(file, codec, scopes.slice(0, 2)));
  const raw = await readFile(file);
  const frames = [];
  for (let offset = 24; offset < raw.length;) {
    const end = offset + 4 + raw.readUInt32BE(offset);
    frames.push(raw.subarray(offset, end));
    offset = end;
  }
  const changed = Buffer.from(raw);
  changed[4 + 24 + frames[0].length + frames[1].length + 16] ^= 1;
  const badLength = Buffer.from(raw);
  badLength.writeUInt32BE(0xffffffff, 24);
  const cases = [
    changed, badLength, raw.subarray(0, -1), raw.subarray(0, -frames.at(-1).length),
    Buffer.concat([raw, Buffer.from('extra')]),
    Buffer.concat([raw.subarray(0, 24), frames[0], frames[3], frames[4], frames[1], frames[2], frames[5]])
  ];
  for (const bytes of cases) {
    await writeFile(file, bytes);
    await assert.rejects(readArchive(file, codec, scopes), /verification failed/);
  }
});

test('archive ID prevents cross-file replacement even after indexing', async t => {
  const {file, codec, source} = await setup(t);
  await writeArchive(file, codec, source, scopes);
  const archive = await readArchive(file, codec, scopes);
  const second = file + '.other';
  await writeArchive(second, codec, source, scopes);
  const firstBytes = await readFile(file), secondBytes = await readFile(second);
  assert.notDeepEqual(firstBytes.subarray(8, 24), secondBytes.subarray(8, 24));
  await writeFile(file, secondBytes);
  await assert.rejects(archive(scopes[0]).getWithMetadata('sensitive-key'), /read failed/);
});

test('changed inventory or source failure leaves no restorable partial file', async t => {
  const {file, codec, source} = await setup(t);
  const store = source(scopes[0]);
  store.getWithMetadata = key => {
    const row = store.rows.get(key);
    store.rows.clear();
    return row;
  };
  await assert.rejects(writeArchive(file, codec, source, scopes), /write failed/);
  await assert.rejects(readArchive(file, codec, scopes), /verification failed/);
  store.list = () => { throw Error('provider secret'); };
  await assert.rejects(writeArchive(file + '.retry', codec, source, scopes), {message: 'Archive write failed'});
});

test('empty stores and records at the exact codec limit round-trip', async t => {
  const {file, codec, source} = await setup(t);
  const empty = [scopes[2]];
  await writeArchive(file, codec, source, empty);
  assert.deepEqual(await (await readArchive(file, codec, empty))(scopes[2]).list(), {blobs: []});
  const record = {data: 'x'.repeat(4 * 1024 * 1024 - 2), etag: 'original'};
  source(scopes[2]).rows.set('full-size', record);
  await writeArchive(file + '.large', codec, source, empty);
  const archive = await readArchive(file + '.large', codec, empty);
  assert.deepEqual(await archive(scopes[2]).getWithMetadata('full-size'), record);
});

test('a backup bound to a site cannot initialize another site using the same key', async t => {
  const {file, codec, source} = await setup(t);
  await writeArchive(file, codec, source, scopes, 'site-a');
  await assert.rejects(readArchive(file, codec, scopes, 'site-b'), /verification failed/);
  await assert.rejects(readArchive(file, codec, scopes), /verification failed/);
  const archive = await readArchive(file, codec, scopes, 'site-a');
  assert.deepEqual(await archive(scopes[0]).list(), source(scopes[0]).list());
});
