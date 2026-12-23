import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectFactory } from '../src/core/factory-view.js';
import { NETWORKS } from '../src/core/networks.js';
const word = (s) => '0x' + s.slice(2).padStart(64, '0');
function provider(change = {}) {
  const timestamp = '0x' + Math.floor(Date.now() / 1000).toString(16);
  return async (url, { body }) => {
    const { method, id, params } = JSON.parse(body);
    const tag = params[0]?.data || method;
    const data = {
      eth_chainId: '0x38',
      eth_blockNumber: '0x20',
      eth_getBlockByNumber: {
        number: '0x16',
        hash: '0x' + 'e'.repeat(64),
        timestamp,
      },
      eth_getStorageAt: word('0x1'),
      eth_getCode: '0x1234',
      '0x631f9852': word('0x0'),
      '0x8da5cb5b': word('0x0'),
      '0x5c60da1b': word(NETWORKS.bsc.circuitImplementation),
      ...(url.includes('publicnode') ? change : {}),
    };
    assert.ok(Object.hasOwn(data, tag));
    return Response.json({ jsonrpc: '2.0', id, result: data[tag] });
  };
}
test('factory view reports four distinct conditions at the common block', async () => {
  const s = await inspectFactory({ fetchImpl: provider() });
  assert.equal(s.block.number, 22);
  assert.deepEqual(s.checks, {
    factoryPin: false,
    seal: false,
    beaconOwner: false,
    circuitPin: true,
  });
});
test('wrong chain, divergent custody or invalid seal cannot pass', async () => {
  for (const edit of [
    { eth_chainId: '0x61' },
    { '0x8da5cb5b': word('0x1') },
    { '0x631f9852': word('0x2') },
  ])
    await assert.rejects(inspectFactory({ fetchImpl: provider(edit) }));
});
