import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/core/session.js';
import { runWatchChecks, createWatcher, overallOf, WATCH_LIMITS } from '../src/core/watcher.js';
import { runLiveShaped } from './helpers.js';
import { NETWORKS } from '../src/core/networks.js';
import { MOCK_PROCESSOR } from '../src/core/mocknode.js';

const target = { processor: MOCK_PROCESSOR, circuitId: 3 };
async function watchOnce(faults = {}, baseline = null, previous = null) {
  const s = createSession({ network: 'mock', faults, sleepImpl: async () => {} });
  return runWatchChecks({ adapter: s.adapter, network: s.network, target, baseline, previous });
}
async function baselineFromVerify() {
  const { r } = await runLiveShaped('popcount8');
  return { netlistSha256: r.netlist.sha256, circuitInfo: r.circuit, circuitImplementation: r.implementation.circuitImplementation, factoryImplementation: r.implementation.factoryImplementation, processorCodeHash: r.implementation.processorCodeHash };
}
const st = (r, id) => r.checks.find((c) => c.id === id)?.state;

test('healthy circuit with a baseline: no FAIL, never PASS, unobservable items listed', async () => {
  const r = await watchOnce({}, await baselineFromVerify());
  assert.equal(st(r, 'netlist_hash'), 'OK');
  assert.equal(st(r, 'circuit_info'), 'OK');
  assert.equal(st(r, 'factory_seal'), 'WARNING', 'mock factory is not sealed, like the real ones');
  assert.equal(r.overall, 'WARNING');
  assert.ok(!r.checks.some((c) => c.state === 'PASS'));
  for (const id of ['wallet_permissions', 'spending_limits', 'input_feeds', 'tx_outcomes']) assert.equal(st(r, id), 'NOT_OBSERVABLE');
});

test('without a baseline the watcher cannot say nothing changed', async () => {
  const r = await watchOnce();
  assert.equal(st(r, 'netlist_hash'), 'WARNING');
});

test('changed netlist hash is FAIL', async () => {
  const r = await watchOnce({ netlistTamper: true }, await baselineFromVerify());
  assert.equal(st(r, 'netlist_hash'), 'FAIL');
  assert.equal(r.overall, 'FAIL');
});

test('implementation change against baseline is FAIL', async () => {
  const r = await watchOnce({ beaconImplementation: '0x000000000000000000000000000000000000dead' }, await baselineFromVerify());
  assert.equal(st(r, 'circuitImplementation'), 'FAIL');
});

test('stale node is FAIL; stuck block height is WARNING', async () => {
  const r = await watchOnce({ staleSeconds: 3600 });
  assert.equal(st(r, 'block_freshness'), 'FAIL');
  const prev = { blockNumber: 10_000_000 };
  const r2 = await watchOnce({}, null, prev);
  assert.equal(st(r2, 'block_progress'), 'FAIL', 'height went backwards');
});

test('wrong chain, RPC down, rate limit: never OK', async () => {
  assert.equal((await watchOnce({ chainId: 1 })).overall, 'FAIL');
  const down = await watchOnce({ down: true });
  assert.equal(down.overall, 'UNKNOWN');
  const { createRpcClient } = await import('../src/core/rpc.js');
  const { createTapeOutAdapter } = await import('../src/core/adapter.js');
  const rpc = createRpcClient({ url: 'https://rpc.example', fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }), sleepImpl: async () => {} });
  const rl = await runWatchChecks({ adapter: createTapeOutAdapter(rpc, NETWORKS.bsc), network: NETWORKS.bsc, target });
  assert.equal(rl.overall, 'FAIL');
  assert.equal(rl.rateLimited, true);
});

test('overall state ordering', () => {
  assert.equal(overallOf([{ state: 'OK' }, { state: 'NOT_OBSERVABLE' }]), 'OK');
  assert.equal(overallOf([{ state: 'OK' }, { state: 'WARNING' }]), 'WARNING');
  assert.equal(overallOf([{ state: 'WARNING' }, { state: 'UNKNOWN' }]), 'UNKNOWN');
  assert.equal(overallOf([{ state: 'UNKNOWN' }, { state: 'FAIL' }]), 'FAIL');
});

function fakeTimers() {
  const q = [];
  return { q, setTimer: (fn, ms) => { q.push({ fn, ms }); return q.length; }, clearTimer: () => { q.length = 0; }, async step() { const t = q.shift(); await t.fn(); return t.ms; } };
}
const ok = () => ({ overall: 'OK', checks: [{ id: 'rpc_health', state: 'OK' }], observed: { blockNumber: 1 }, at: 'now' });
const bad = () => ({ overall: 'UNKNOWN', checks: [{ id: 'rpc_health', state: 'UNKNOWN' }], observed: {}, at: 'now' });

test('scheduler: interval has a floor of 30 s', () => {
  const w = createWatcher({ runOnce: ok, intervalSec: 1, ...fakeTimers() });
  assert.equal(w.intervalSec, WATCH_LIMITS.minIntervalSec);
});

test('scheduler: exponential backoff on RPC trouble, capped, reset on success', async () => {
  const t = fakeTimers(); let n = 0;
  const seq = [bad, bad, bad, bad, bad, bad, ok];
  const w = createWatcher({ runOnce: async () => seq[Math.min(n++, seq.length - 1)](), intervalSec: 60, ...t });
  w.start();
  const delays = [];
  for (let i = 0; i < 7; i++) delays.push(await t.step());
  assert.deepEqual(delays, [0, 120_000, 240_000, 480_000, 900_000, 900_000, 900_000]);
  await t.step();
  assert.equal(t.q[0].ms, 60_000, 'back to the normal interval after a good run');
});

test('scheduler: rate limit stops polling until a manual restart', async () => {
  const t = fakeTimers(); const states = [];
  const w = createWatcher({ runOnce: async () => ({ ...bad(), rateLimited: true }), onState: (s) => states.push(s.state), ...t });
  w.start(); await t.step();
  assert.equal(w.state, 'stopped');
  assert.match(w.stopReason, /rate-limited/);
  assert.equal(t.q.length, 0, 'no further polls scheduled');
});

test('scheduler: stop cancels the pending poll', async () => {
  const t = fakeTimers();
  const w = createWatcher({ runOnce: ok, ...t });
  w.start(); await t.step(); w.stop();
  assert.equal(t.q.length, 0);
  assert.equal(w.state, 'stopped');
});
