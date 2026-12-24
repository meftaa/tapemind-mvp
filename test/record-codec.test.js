import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createCodec} from '../netlify/lib/record-codec.mjs';
import {cleanWorkspace, snapshot} from '../src/web/workspace.js';

const generate = () => randomBytes(32).toString('base64');
const codec = createCodec(generate());
const scope = 'tm-account-v1', key = 'workspace/' + 'a'.repeat(64);

test('record encryption requires a canonical 32-byte base64 key and a storage location', () => {
  const valid = generate();
  for (const bad of [null, undefined, '', randomBytes(32), valid.trimEnd()+' ', valid.slice(0,-1),
    randomBytes(31).toString('base64'), randomBytes(33).toString('base64'), 'A'.repeat(42)+'B=']) {
    assert.throws(() => createCodec(bad), /^Error: Invalid storage key$/);
  }
  assert.throws(() => codec.encode(scope, '', null));
  assert.throws(() => codec.encode(undefined, key, null));
});

test('small values skip unhelpful compression and never silently lose fields', () => {
  for (const value of [null, '', true, 0, {}, [], {used:true}]) {
    const bytes = codec.encode(scope, key, value);
    assert.equal(bytes[1], 0);
    assert.equal(bytes.length, Buffer.byteLength(JSON.stringify(value)) + 30);
    assert.deepEqual(codec.decode(scope, key, bytes), value);
  }
  for (const value of [undefined, {field:undefined}, {value:Infinity}, [NaN], '表'.repeat(1500000)]) {
    assert.throws(() => codec.encode(scope, key, value));
  }
});

test('record authentication rejects changes to row, namespace, key, version, compression, IV, payload and tag', () => {
  const value = {email:'sample@example.org', googleName:'测试 নাম'};
  const bytes = codec.encode(scope, key, value);
  assert.notDeepEqual(bytes, codec.encode(scope, key, value));
  assert.equal(bytes.includes(value.email), false);
  assert.deepEqual(codec.decode(scope, key, Uint8Array.from(bytes)), value);
  assert.throws(() => codec.decode('tm-auth-v1', key, bytes));
  assert.throws(() => codec.decode(scope, key+'b', bytes));
  assert.throws(() => createCodec(generate()).decode(scope, key, bytes));
  for (const cut of [0, 29, bytes.length-1]) assert.throws(() => codec.decode(scope, key, bytes.subarray(0,cut)));
  for (const i of [0, 1, 2, 14, bytes.length-1]) {
    const changed = Buffer.from(bytes);
    changed[i] ^= 1;
    assert.throws(() => codec.decode(scope, key, changed));
  }
});

test('compressed drafts and multilingual version histories recover exactly with layout and metadata', () => {
  const draft = snapshot({design:{inputs:2,gates:[[2,3],[2,4],[3,4],[5,6]]},target:'XOR',sample:2,
    pos:[[155,80],[250,40],[250,130],[380,80]]});
  const projects = Array.from({length:100},(_,i)=>({...draft,version:i+1,favorite:i%4===0,
    name:['Circuit','电路','সার্কিট'][i%3]+' '+i, date:new Date(1700000000000+i*1000).toISOString()}));
  const value = {revision:'c7304040-483c-4bb9-9548-8b73756c5b74',workspace:cleanWorkspace({draft,projects})};
  const bytes = codec.encode(scope, key, value);
  assert.equal(bytes[1], 1);
  assert.ok(bytes.length < Buffer.byteLength(JSON.stringify(value)));
  assert.deepEqual(codec.decode(scope, key, bytes), value);
});
