import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estimateCircuitGas } from '../src/core/circuit-gas.js';
import { reportHash } from '../src/core/report.js';
import { toQuantity } from '../src/core/hex.js';

const report = JSON.parse(
  readFileSync(new URL('../examples/live/live-bsc-3151.json', import.meta.url)),
);
const block = report.chain.block;
const validOutput =
  '0x' + '20'.padStart(64, '0') + '1'.padStart(64, '0') + '08'.padEnd(64, '0');

function provider(t, override = () => {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, req) => {
    assert.equal(url, report.chain.rpc);
    assert.equal(req.redirect, 'error');
    assert.equal(req.credentials, 'omit');
    const { id, method, params } = JSON.parse(req.body);
    calls.push({ method, params });
    const result = {
      eth_chainId: '0x38',
      eth_getBlockByNumber: {
        number: block.tag,
        hash: block.hash,
        timestamp: toQuantity(block.timestamp),
        gasLimit: '0x3938700',
      },
      eth_call: validOutput,
      eth_estimateGas: '0x2b082',
      eth_gasPrice: '0x2faf080',
    }[method];
    const reply = { id, jsonrpc: '2.0', result };
    return override(reply, method, calls.length) ?? Response.json(reply);
  });
  return calls;
}
const quote = () => estimateCircuitGas({ report, input: '255' });
test('quote checks identity on both sides, uses eval(uint256,bytes) and computes exact decimal BNB', async (t) => {
  const calls = provider(t);
  const q = await quote();
  assert.equal(q.output, '8');
  assert.equal(q.gasUnits, '176258');
  assert.equal(q.estimatedFeeWei, '8812900000000');
  assert.equal(q.estimatedFeeBnb, '0.0000088129');
  assert.match(q.notice, /Estimate/);
  assert.deepEqual(
    calls.map((c) => c.method),
    [
      'eth_chainId',
      'eth_getBlockByNumber',
      'eth_call',
      'eth_estimateGas',
      'eth_gasPrice',
      'eth_chainId',
      'eth_getBlockByNumber',
    ],
  );
  assert.deepEqual(calls[2].params, calls[3].params);
  assert.deepEqual(calls[3].params, [
    {
      to: report.subject.processor,
      data:
        '0x934d06ea' +
        'c4f'.padStart(64, '0') +
        '40'.padStart(64, '0') +
        '1'.padStart(64, '0') +
        'ff'.padEnd(64, '0'),
    },
    block.tag,
  ]);
});
test('incorrect report, unsupported RPC, invalid inputs and abort cause no requests', async (t) => {
  const calls = provider(t);
  for (const input of [256, -1, 0.5, '', null, {}, true, '0x10'])
    await assert.rejects(estimateCircuitGas({ report, input }));
  for (const patch of [
    { mode: 'mock' },
    { reportSha256: '0x00' },
    { chain: { ...report.chain, rpc: 'https://example.org' } },
    { result: { status: 'UNKNOWN' } },
  ]) {
    const r = { ...report, ...patch };
    if (!patch.reportSha256) r.reportSha256 = await reportHash(r);
    await assert.rejects(estimateCircuitGas({ report: r, input: 1 }));
  }
  await assert.rejects(
    estimateCircuitGas({ report, input: 0, signal: AbortSignal.abort() }),
  );
  assert.equal(calls.length, 0);
});
for (const [name, idx, result, pattern] of [
  ['wrong chain', 1, '0x61', /chain 56/],
  [
    'wrong output',
    3,
    validOutput.replace(/08(0{62})$/, '07$1'),
    /output mismatch/,
  ],
  ['noncanonical gas', 4, '0x0123', /Invalid gas/],
  ['above block limit', 4, '0xfffffff', /Inconsistent/],
  ['missing price', 5, null, /unavailable/],
  ['network switches', 6, '0x1', /chain 56/],
]) {
  test('rejects ' + name, async (t) => {
    const calls = provider(t, (r, m, i) => {
      if (i === idx) r.result = result;
    });
    await assert.rejects(quote(), pattern);
    assert.equal(calls.length, idx);
  });
}
test('reorg invalidates a completed quote', async (t) => {
  provider(t, (r, m, i) => {
    if (i === 7) r.result.hash = '0x' + '1'.repeat(64);
  });
  await assert.rejects(quote(), /Block differs/);
});
test('HTTP 429 stops immediately without provider rotation', async (t) => {
  const calls = provider(t, () => new Response(null, { status: 429 }));
  await assert.rejects(quote(), /429/);
  assert.equal(calls.length, 1);
});
test('rejects RPC envelope mismatch', async (t) => {
  provider(t, (r) => {
    r.id++;
  });
  await assert.rejects(quote(), /envelope/);
});
