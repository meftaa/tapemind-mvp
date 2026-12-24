import test from 'node:test';
import assert from 'node:assert/strict';
import {copyRecords} from '../netlify/lib/copy-records.mjs';

function fixture(data = {}) {
  const rows = new Map();
  let version = 0;
  const put = (key, data) => rows.set(key, {data: structuredClone(data), etag: String(++version)});
  for (const [key, value] of Object.entries(data)) put(key, value);
  const writes = [];
  return {
    rows, put, writes,
    list({prefix}) {
      assert.equal(prefix, '');
      return {blobs: [...rows.keys()].map(key => ({key}))};
    },
    getWithMetadata(key, options) {
      assert.deepEqual(options, {type: 'json'});
      return structuredClone(rows.get(key) ?? null);
    },
    setJSON(key, value, condition) {
      assert.deepEqual(condition, {onlyIfNew: true});
      writes.push(key);
      if (rows.has(key)) return {modified: false};
      put(key, value);
      return {modified: true};
    }
  };
}

const apply = {apply: true};
const records = {
  'workspace/id': {draft: {gates: ['A','B']}, projects: [{name: 'ডিজাইন 电路'}]},
  'profile/id': {username: 'example', nextChangeAt: 500},
  'username/example': {owner: 'id', token: 'test'},
  'identity/id': {id: 'id', email: 'fixture@example.org'},
  'flow/id': {used: true},
  'session/id': {expires: 0},
  'future/key': {unknown: [null, false, 0, '']}
};

test('dry run accounts for every key, then applies, verifies, and resumes without modifying source', async () => {
  const source = fixture(records);
  const snapshot = structuredClone(source.rows);
  const target = fixture({'profile/id': {nextChangeAt: 500, username: 'example'}});
  const bytes = Object.values(records).reduce((n, value) => n + Buffer.byteLength(JSON.stringify(value)), 0);
  assert.deepEqual(await copyRecords(source, target), {source: 7, existing: 1, copied: 0, verified: 1, missing: 6, bytes});
  assert.equal(target.writes.length, 0);
  await assert.rejects(copyRecords(source, target, {apply: 'false'}), /arguments/);
  assert.deepEqual(await copyRecords(source, target, apply), {source: 7, existing: 1, copied: 6, verified: 7, missing: 0, bytes});
  assert.deepEqual(await copyRecords(source, target, apply), {source: 7, existing: 7, copied: 0, verified: 7, missing: 0, bytes});
  assert.equal(target.writes.length, 6);
  for (const [key, value] of Object.entries(records)) assert.deepEqual(target.rows.get(key).data, value);
  assert.deepEqual(source.rows, snapshot);
  assert.deepEqual(source.writes, []);
});

test('target conflicts or extra records abort preflight without writing or leaking details', async () => {
  for (const data of [{'future/key': 'secret'}, {'extra/key': 'secret'}]) {
    const target = fixture(data);
    for (const options of [{}, apply]) {
      await assert.rejects(copyRecords(fixture(records), target, options), error =>
        /target/i.test(error.message) && !/secret|key/.test(error.message));
    }
    assert.deepEqual(target.writes, []);
  }
});

test('interrupted writes resume safely even if the failed request committed', async () => {
  const source = fixture(records);
  const target = fixture();
  const write = target.setJSON;
  target.setJSON = (...args) => {
    const result = write(...args);
    if (target.writes.length === 2) throw Error('secret connection string');
    return result;
  };
  await assert.rejects(copyRecords(source, target, apply), {message: 'Migration write failed'});
  target.setJSON = write;
  const result = await copyRecords(source, target, apply);
  assert.equal(result.existing, 2);
  assert.equal(result.copied, 5);
  assert.equal(result.verified, 7);
  assert.equal(target.writes.length, 7);
});

test('conditional insert never clobbers a concurrent target write', async () => {
  const target = fixture();
  const write = target.setJSON;
  target.setJSON = (key, ...args) => {
    target.put(key, 'new data');
    return write(key, ...args);
  };
  await assert.rejects(copyRecords(fixture({id: 'old data'}), target, apply), /Concurrent/);
  assert.equal(target.rows.get('id').data, 'new data');
});

test('detects source updates, extra or lost keys, and corrupt target readback', async () => {
  for (const [action, expected] of [
    [(s,t) => s.put('id', 'updated'), /Source revision/],
    [(s,t) => s.put('extra', 'new'), /Source inventory/],
    [(s,t) => s.rows.delete('id'), /Missing record/],
    [(s,t) => t.put('extra', 'new'), /Target inventory/],
    [(s,t) => t.put('id', 'corrupt'), /Target content/],
    [(s,t) => t.rows.delete('id'), /Missing record/]
  ]) {
    const source = fixture({id: 'initial'});
    const target = fixture();
    const write = target.setJSON;
    target.setJSON = (...args) => {
      const result = write(...args);
      action(source, target);
      return result;
    };
    await assert.rejects(copyRecords(source, target, apply), expected);
  }
});

test('missing revisions, unsupported metadata or duplicate keys stop migration', async () => {
  const source = fixture({id: 1});
  const target = fixture();
  source.rows.get('id').metadata = {label: 'legacy'};
  await assert.rejects(copyRecords(source, target, apply), /metadata/);
  source.rows.set('id', {data: 1});
  await assert.rejects(copyRecords(source, target, apply), /revision/);
  source.list = () => ({blobs: [{key: 'id'}, {key: 'id'}]});
  await assert.rejects(copyRecords(source, target, apply), /inventory/);
  assert.equal(target.writes.length, 0);
});

test('final inventory catches updates after a successful readback', async () => {
  const target = fixture();
  target.list = () => {
    if (!target.rows.size) return {blobs: []};
    target.put('id', 'changed');
    return {blobs: [{key: 'id', etag: target.rows.get('id').etag}]};
  };
  await assert.rejects(copyRecords(fixture({id: 'original'}), target, apply), /Target inventory/);
});
