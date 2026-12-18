import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRpcClient, validateRpcUrl, RpcError } from '../src/core/rpc.js';
import { encodeRevert } from '../src/core/abi.js';

const noSleep = async () => {};
function fakeFetch(handler) {
  const log = [];
  const f = async (url, init) => { const body = JSON.parse(init.body); log.push({ url, body }); return handler(body, log.length, init); };
  f.log = log;
  return f;
}
const json = (obj, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => obj });
const reply = (b, result) => (Array.isArray(b) ? b.map((x) => ({ jsonrpc: '2.0', id: x.id, result })) : { jsonrpc: '2.0', id: b.id, result });

test('refuses non-read methods before any network traffic', async () => {
  const f = fakeFetch((b) => json(reply(b, '0x1')));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep });
  for (const m of ['eth_sendRawTransaction', 'eth_sendTransaction', 'eth_sign', 'personal_sign', 'eth_signTypedData_v4', 'eth_accounts', 'eth_getLogs', 'debug_traceCall']) {
    await assert.rejects(c.request(m, []), (e) => e.kind === 'refused', m);
  }
  await assert.rejects(c.batch([['eth_call', []], ['eth_sendRawTransaction', ['0x']]]), (e) => e.kind === 'refused');
  assert.equal(f.log.length, 0);
});

test('only https RPC URLs (http for localhost) are accepted', () => {
  assert.throws(() => validateRpcUrl('http://rpc.example'), RpcError);
  assert.throws(() => validateRpcUrl('ftp://rpc.example'), RpcError);
  assert.throws(() => validateRpcUrl('javascript:alert(1)'), RpcError);
  assert.equal(validateRpcUrl('http://127.0.0.1:8545'), 'http://127.0.0.1:8545');
  assert.equal(validateRpcUrl('https://bsc-dataseed.bnbchain.org'), 'https://bsc-dataseed.bnbchain.org');
});

test('HTTP 429 stops the client for good and never tries another endpoint', async () => {
  const f = fakeFetch(() => json({}, 429));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep });
  await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'rate_limited');
  await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'rate_limited');
  assert.equal(f.log.length, 1, 'no retry after 429');
  assert.ok(f.log.every((l) => l.url === 'https://rpc.example'));
  assert.equal(c.stats.rateLimited, true);
});

test('a rate-limit error message inside JSON-RPC also stops the client', async () => {
  const f = fakeFetch((b) => json({ jsonrpc: '2.0', id: b.id, error: { code: -32005, message: 'limit exceeded' } }));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep });
  await assert.rejects(c.request('eth_blockNumber'), (e) => e.kind === 'rate_limited');
  await assert.rejects(c.request('eth_blockNumber'), (e) => e.kind === 'rate_limited');
  assert.equal(f.log.length, 1);
});

test('timeouts and transport errors retry a bounded number of times, then fail', async () => {
  const hang = fakeFetch((b, n, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted')))));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: hang, sleepImpl: noSleep, timeoutMs: 20, maxRetries: 1 });
  await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'timeout');
  assert.equal(hang.log.length, 2);
  const down = fakeFetch(() => { throw new TypeError('fetch failed'); });
  const d = createRpcClient({ url: 'https://rpc.example', fetchImpl: down, sleepImpl: noSleep, maxRetries: 2 });
  await assert.rejects(d.request('eth_chainId'), (e) => e.kind === 'transport');
  assert.equal(down.log.length, 3);
});

test('5xx is retried, 4xx is not', async () => {
  let n = 0;
  const f = fakeFetch((b) => (++n < 2 ? json({}, 503) : json(reply(b, '0x38'))));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep });
  assert.equal(await c.request('eth_chainId'), '0x38');
  const g = fakeFetch(() => json({}, 403));
  const d = createRpcClient({ url: 'https://rpc.example', fetchImpl: g, sleepImpl: noSleep });
  await assert.rejects(d.request('eth_chainId'), (e) => e.kind === 'http');
  assert.equal(g.log.length, 1);
});

test('malformed responses are errors, not data', async () => {
  for (const bad of [null, 'x', { jsonrpc: '1.0', id: 1, result: '0x1' }, { jsonrpc: '2.0', id: 999, result: '0x1' }, { jsonrpc: '2.0', id: 1 }]) {
    const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: fakeFetch(() => json(bad)), sleepImpl: noSleep });
    await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'malformed', JSON.stringify(bad));
  }
  const nonJson = createRpcClient({ url: 'https://rpc.example', fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }), sleepImpl: noSleep });
  await assert.rejects(nonJson.request('eth_chainId'), (e) => e.kind === 'malformed');
});

test('reverts are decoded', async () => {
  const f = fakeFetch((b) => json({ jsonrpc: '2.0', id: b.id, error: { code: 3, message: 'execution reverted', data: encodeRevert('has latch: use step') } }));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep });
  await assert.rejects(c.request('eth_call', [{}, 'latest']), (e) => e.kind === 'revert' && e.reason === 'has latch: use step');
});

test('call budget bounds the total number of calls', async () => {
  const f = fakeFetch((b) => json(reply(b, '0x1')));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep, maxCalls: 3 });
  for (let i = 0; i < 3; i++) await c.request('eth_chainId');
  await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'budget');
});

test('minimum gap between requests is enforced', async () => {
  let t = 0; const waits = [];
  const f = fakeFetch((b) => json(reply(b, '0x1')));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, now: () => t, sleepImpl: async (ms) => { waits.push(ms); t += ms; }, minGapMs: 150 });
  await c.request('eth_chainId'); await c.request('eth_chainId');
  assert.deepEqual(waits, [150]);
});

test('batches are chunked and keep per-entry errors', async () => {
  const f = fakeFetch((b) => json(b.map((x, i) => (i === 1 ? { jsonrpc: '2.0', id: x.id, error: { code: 3, message: 'execution reverted: nope' } } : { jsonrpc: '2.0', id: x.id, result: '0x' + x.id.toString(16) }))));
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: f, sleepImpl: noSleep, batchSize: 3 });
  const r = await c.batch(Array.from({ length: 6 }, () => ['eth_call', [{}, 'latest']]));
  assert.equal(f.log.length, 2);
  assert.equal(r.length, 6);
  assert.equal(r[1].ok, false); assert.equal(r[1].error.kind, 'revert');
  assert.equal(r[0].ok, true);
  const short = fakeFetch((b) => json(b.slice(1).map((x) => ({ jsonrpc: '2.0', id: x.id, result: '0x' }))));
  const d = createRpcClient({ url: 'https://rpc.example', fetchImpl: short, sleepImpl: noSleep, batchSize: 3 });
  await assert.rejects(d.batch([['eth_call', []], ['eth_call', []]]), (e) => e.kind === 'malformed');
});

test('cancellation stops the client', async () => {
  const ctrl = new AbortController(); ctrl.abort();
  const c = createRpcClient({ url: 'https://rpc.example', fetchImpl: fakeFetch((b) => json(reply(b, '0x1'))), sleepImpl: noSleep, signal: ctrl.signal });
  await assert.rejects(c.request('eth_chainId'), (e) => e.kind === 'aborted');
});
