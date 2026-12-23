import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewBsc } from '../src/core/bsc-review.js';

// Only test refusal paths with synthetic headers. These cases never supply a contract response.
for (const [name, pattern] of [
  ['wrong chain', /chain 56/],
  ['wrong height', /Invalid block/],
  ['malformed hash', /Invalid block/],
  ['stale', /freshness/],
  ['future', /freshness/],
  ['disagree', /disagree/],
]) {
  test('rejects ' + name + ' before contract reads', async (t) => {
    const methods = [];
    const now = Math.floor(Date.now() / 1000);
    t.mock.method(globalThis, 'fetch', async (url, init) => {
      const { method, id, params } = JSON.parse(init.body);
      methods.push(method);
      const second = url.includes('publicnode');
      let result;
      if (method === 'eth_chainId')
        result = name === 'wrong chain' ? '0x61' : '0x38';
      else if (method === 'eth_blockNumber')
        result = second ? '0x101' : '0x100';
      else if (method === 'eth_getBlockByNumber') {
        assert.deepEqual(params, ['0xf6', false]);
        result = {
          number: name === 'wrong height' ? '0xf7' : params[0],
          timestamp:
            '0x' +
            (
              now + (name === 'future' ? 500 : name === 'stale' ? -500 : 0)
            ).toString(16),
          hash:
            name === 'malformed hash'
              ? '0x12'
              : '0x' + (second && name === 'disagree' ? 'ab' : 'cd').repeat(32),
        };
      }
      return Response.json({ id, jsonrpc: '2.0', result });
    });
    const result = await reviewBsc();
    assert.equal(result.status, 'INCONCLUSIVE');
    assert.match(result.errors.join(' '), pattern);
    assert.equal(result.watch, null);
    assert.deepEqual(result.reports, []);
    assert.ok(
      methods.every((m) =>
        ['eth_chainId', 'eth_blockNumber', 'eth_getBlockByNumber'].includes(m),
      ),
    );
  });
}
test('honors cancellation before network access', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', () => {
    throw Error('unexpected request');
  });
  const result = await reviewBsc({ signal: AbortSignal.abort() });
  assert.equal(result.status, 'INCONCLUSIVE');
  assert.equal(mock.mock.callCount(), 0);
});
