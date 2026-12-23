import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  reviewEvidence,
  recordReview,
  shadowEval,
} from '../src/core/public-review.js';
import { reportHash } from '../src/core/report.js';
import {
  canonicalJson,
  sha256Hex,
  hexToBytes,
  toQuantity,
} from '../src/core/hex.js';
import { encodeBytesReturn, encodeWordsReturn } from '../src/core/abi.js';
import { FUNCTIONS } from '../src/core/adapter.js';

const {
  reports: [report],
  watch,
} = JSON.parse(
  readFileSync(new URL('../evidence/public-inspection.json', import.meta.url)),
).review;
const b = report.chain.block;
function provider({
  wrongChain = false,
  reorg = false,
  wrongCircuit = false,
  output = 8,
} = {}) {
  let blocks = 0;
  const calls = [];
  const fetchImpl = async (url, init) => {
    assert.equal(url, 'https://bsc-rpc.publicnode.com');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    const { method, id, params } = JSON.parse(init.body);
    calls.push(method);
    let result;
    if (method === 'eth_chainId') result = wrongChain ? '0x61' : '0x38';
    else if (method === 'eth_getBlockByNumber') {
      assert.deepEqual(params, [b.tag, false]);
      blocks++;
      result = {
        number: b.tag,
        timestamp: toQuantity(b.timestamp),
        hash: reorg && blocks === 2 ? '0x' + 'a'.repeat(64) : b.hash,
      };
    } else {
      assert.equal(method, 'eth_call');
      assert.equal(params[1], b.tag);
      const { to, data } = params[0];
      const sel = data.slice(0, 10);
      assert.equal(
        to,
        sel === FUNCTIONS.isCPU.sel
          ? report.implementation.factory
          : report.subject.processor,
      );
      switch (sel) {
        case FUNCTIONS.isCPU.sel:
          result = encodeWordsReturn([1]);
          break;
        case FUNCTIONS.circuitInfo.sel:
          result = encodeWordsReturn([8, 4, 0, 55]);
          break;
        case FUNCTIONS.netlist.sel:
          result = encodeBytesReturn(
            hexToBytes(wrongCircuit ? '0x00' : report.netlist.hex),
          );
          break;
        case FUNCTIONS.eval.sel:
          result = encodeBytesReturn(Uint8Array.of(output));
          break;
        default:
          assert.fail('Unexpected method');
      }
    }
    return Response.json({ jsonrpc: '2.0', id, result });
  };
  return { calls, fetchImpl };
}

test('public Guardian opens only read evidence while preserving factory warnings', async () => {
  const a = await reviewEvidence(report, watch);
  assert.equal(a.status, 'OPEN_READ_ONLY');
  assert.equal(a.release, 'BLOCKED');
  assert.equal(a.blockNumber, b.number);
  assert.ok(a.warnings.some((w) => w.includes('sealed')));
  assert.equal((await reviewEvidence(report)).watchSha256, null);
});
test('bad evidence stays blocked even after a self-hash is recomputed', async () => {
  for (const edit of [
    (r) => (r.mode = 'mock'),
    (r) => (r.chain.reportedChainId = 97),
    (r) => (r.subject.processor = '0x' + '0'.repeat(40)),
    (r) => (r.netlist.hex = '0x11'),
    (r) => (r.method.coverage.checked = 1),
    (r) => (r.method.differential.status = 'disagree'),
    (r) => (r.chain.block.hash = '0x00'),
    (r) => (r.checks = r.checks.filter((c) => c.id !== 'registered')),
  ]) {
    const r = structuredClone(report);
    edit(r);
    r.reportSha256 = await reportHash(r);
    assert.equal((await reviewEvidence(r, watch)).status, 'BLOCKED');
  }
  assert.equal(
    (await reviewEvidence({ ...report, reportSha256: 'invalid' })).status,
    'BLOCKED',
  );
});
test('failed, foreign or drifted observations invalidate admission', async () => {
  for (const edit of [
    (w) => (w.overall = 'UNKNOWN'),
    (w) => w.target.circuitId++,
    (w) => (w.observed.netlistSha256 = 'stale'),
    (w) => (w.observed.processorCodeHash = null),
    (w) => (w.checks = []),
    (w) => (w.observed.blockNumber = b.number - 1),
  ]) {
    const w = structuredClone(watch);
    edit(w);
    assert.equal((await reviewEvidence(report, w)).status, 'BLOCKED');
  }
});
test('review note binds evidence and cannot authorize release', async () => {
  const data = {
    report,
    watch,
    reviewer: 'Operator',
    note: 'Review factory source',
  };
  for (const decision of ['HOLD', 'REVIEWED']) {
    const { reviewSha256, ...body } = await recordReview({ ...data, decision });
    assert.equal(body.decision, decision);
    assert.equal(body.release, 'BLOCKED');
    assert.equal(body.reportSha256, report.reportSha256);
    assert.equal(reviewSha256, await sha256Hex(canonicalJson(body)));
  }
  await assert.rejects(recordReview({ ...data, decision: 'APPROVE' }));
  await assert.rejects(
    recordReview({ ...data, reviewer: ' ', decision: 'HOLD' }),
  );
});
test('shadow replay repeats registration, metadata and netlist checks inside two block reads', async () => {
  const { calls, fetchImpl } = provider();
  const { shadowSha256, ...result } = await shadowEval({
    report,
    watch,
    input: '255',
    fetchImpl,
  });
  assert.equal(result.status, 'MATCH');
  assert.equal(result.expected, '8');
  assert.equal(result.local, result.expected);
  assert.equal(result.observed, result.expected);
  assert.equal(result.release, 'BLOCKED');
  assert.equal(await sha256Hex(canonicalJson(result)), shadowSha256);
  const pin = ['eth_chainId', 'eth_getBlockByNumber'];
  assert.deepEqual(calls, [...pin, ...Array(4).fill('eth_call'), ...pin]);
});
test('different contract result surfaces mismatch without unlocking', async () => {
  const result = await shadowEval({
    report,
    input: 255,
    ...provider({ output: 7 }),
  });
  assert.equal(result.status, 'MISMATCH');
  assert.equal(result.release, 'BLOCKED');
  assert.equal(result.observed, '7');
});
test('wrong network, replaced netlist and late fork stop the shadow read', async () => {
  const params = { report, watch, input: 255 };
  await assert.rejects(
    shadowEval({ ...params, ...provider({ wrongChain: true }) }),
    /chain 56/,
  );
  await assert.rejects(
    shadowEval({ ...params, ...provider({ wrongCircuit: true }) }),
    /netlist mismatch/,
  );
  await assert.rejects(
    shadowEval({ ...params, ...provider({ reorg: true }) }),
    /Block differs/,
  );
});
test('bad input and cancelled reads do not contact a provider', async () => {
  const { calls, fetchImpl } = provider();
  await assert.rejects(shadowEval({ report, input: 256, fetchImpl }));
  await assert.rejects(
    shadowEval({ report, input: 0, fetchImpl, signal: AbortSignal.abort() }),
  );
  assert.equal(calls.length, 0);
});
