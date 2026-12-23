import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkedAddress,
  lookup,
  confirmHeader,
  checkHeader,
} from '../src/core/public-inspector.js';
const address = '0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF';
const timestamp = Math.floor(Date.now() / 1000);
const hash = '0x' + 'a'.repeat(64);
const block = { number: 45, timestamp, hash };
const report = {
  mode: 'live',
  result: { status: 'VERIFIED_AGAINST_SPEC' },
  chain: {
    key: 'bsc',
    reportedChainId: 56,
    block,
    rpc: 'https://bsc-rpc.publicnode.com',
  },
};
function fake(overrides = {}) {
  const values = {
    eth_chainId: '0x38',
    eth_blockNumber: '0x2d',
    eth_getBlockByNumber: {
      ...block,
      number: '0x2d',
      timestamp: '0x' + timestamp.toString(16),
    },
    eth_getCode: '0x',
    ...overrides,
  };
  return async (_, init) => {
    const { method, id } = JSON.parse(init.body);
    assert.ok(Object.hasOwn(values, method));
    return Response.json({ jsonrpc: '2.0', id, result: values[method] });
  };
}
test('checksum and nonzero address', () => {
  assert.equal(checkedAddress(address), address.toLowerCase());
  for (const x of ['0x123', '0x' + '0'.repeat(40), address.replace('6A', '6a')])
    assert.throws(() => checkedAddress(x));
});
test('reject inconsistent headers', () => {
  for (const b of [
    null,
    { ...block, number: 42 },
    { ...block, hash: '0x' + '0'.repeat(64) },
    { ...block, timestamp: timestamp + 180 },
  ])
    assert.throws(() => checkHeader(b, 45));
});
test('unregistered code-free address is not a circuit', async () => {
  const data = await lookup({
    network: 'bsc',
    address,
    id: '',
    fetchImpl: fake(),
  });
  assert.equal(data.registered, false);
  assert.equal(data.info, null);
});
test('alternate endpoint confirms only a matching header', async () => {
  assert.equal(
    (await confirmHeader(report, { fetchImpl: fake() })).sameSource,
    false,
  );
  await assert.rejects(
    confirmHeader(report, { fetchImpl: fake({ eth_chainId: '0x61' }) }),
    /mismatch/,
  );
  await assert.rejects(
    confirmHeader(
      {
        ...report,
        chain: {
          ...report.chain,
          block: { ...block, hash: '0x' + 'b'.repeat(64) },
        },
      },
      { fetchImpl: fake() },
    ),
    /mismatch/,
  );
});
test('head route restricts methods, hides provider URL and fails closed', async (t) => {
  const key = 'TAPEMIND_BSC_RPC_URL',
    lock = 'TAPEMIND_BSC_FREE_ONLY';
  const env = { ...process.env };
  t.after(() => {
    for (const k of [key, lock]) {
      if (env[k] === undefined) delete process.env[k];
      else process.env[k] = env[k];
    }
  });
  process.env[key] = 'https://example.org/private-route';
  delete process.env[lock];
  const { default: read } = await import('../netlify/functions/chain-head.mjs');
  const url = 'https://example.org/api/chain-head';
  assert.equal((await read(new Request(url + '?method=test'))).status, 405);
  assert.equal((await read(new Request(url, { method: 'POST' }))).status, 405);
  const response = await read(new Request(url));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes('private-route'));
  process.env[lock] = 'true';
  t.mock.method(globalThis, 'fetch', fake());
  const { default: enabled } =
    await import('../netlify/functions/chain-head.mjs?enabled');
  for (let i = 0; i < 2; i++) {
    const res = await enabled(new Request(url));
    assert.equal(res.status, 200);
    assert.ok(!(await res.text()).includes('private-route'));
  }
  assert.equal(fetch.mock.callCount(), 3);
});
