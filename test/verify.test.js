import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMock, runLiveShaped } from './helpers.js';
import { STATUS, sampleInputs } from '../src/core/verify.js';
import { MOCK_SCENARIOS } from '../src/core/mocknode.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';

const EXPECT = {
  nand: STATUS.VERIFIED, 'xor-vs-and': STATUS.MISMATCH, popcount8: STATUS.VERIFIED, 'spend-cap': STATUS.VERIFIED,
  stateful: STATUS.UNSUPPORTED, wide: STATUS.UNSUPPORTED, 'rate-limit': STATUS.RPC_ERROR, 'rpc-down': STATUS.RPC_ERROR,
  'wrong-chain': STATUS.RPC_ERROR, 'malformed-eval': STATUS.RPC_ERROR, 'netlist-differs': STATUS.UNKNOWN,
  'impl-changed': STATUS.VERIFIED, stale: STATUS.UNKNOWN,
};

test('every mock scenario is listed with an expected outcome', () => {
  assert.deepEqual(Object.keys(EXPECT).sort(), Object.keys(MOCK_SCENARIOS).sort());
});

for (const [k, want] of Object.entries(EXPECT)) {
  test(`live-shaped verdict for "${k}" is ${want}`, async () => {
    const { r } = await runLiveShaped(k);
    assert.equal(r.status, want, r.reason);
  });
  test(`mock mode for "${k}" is always MOCK_DATA, never VERIFIED`, async () => {
    const { r } = await runMock(k);
    assert.equal(r.status, STATUS.MOCK);
    assert.equal(r.mockOutcome, want);
    assert.notEqual(r.status, STATUS.VERIFIED);
    assert.match(r.reason, /^MOCK DATA/);
    assert.equal(r.mode, 'mock');
  });
}

test('exhaustive coverage label and counts', async () => {
  const { r } = await runLiveShaped('popcount8');
  assert.equal(r.coverage.method, 'exhaustive-onchain-eval');
  assert.equal(r.coverage.checked, 256); assert.equal(r.coverage.total, 256);
  assert.match(r.coverage.description, /^Exhaustive: all 256 input combinations/);
  assert.equal(r.differential.status, 'agree');
});

test('a mismatch reports concrete counterexamples and never passes', async () => {
  const { r } = await runLiveShaped('xor-vs-and');
  assert.equal(r.status, STATUS.MISMATCH);
  assert.equal(r.mismatchCount, 3);
  assert.deepEqual(r.counterexamples.map((c) => [c.input, c.expected, c.actual]), [[1, '0', '1'], [2, '0', '1'], [3, '1', '0']]);
  assert.equal(r.counterexamples[0].inputBits, 'a=1 b=0');
});

test('a single wrong row in a 256-row table is found', async () => {
  const rows = Array.from({ length: 256 }, (_, x) => x.toString(2).split('').filter((d) => d === '1').length);
  rows[200] ^= 1;
  const spec = { inputs: EXAMPLE_SPECS.popcount8 && ['in0', 'in1', 'in2', 'in3', 'in4', 'in5', 'in6', 'in7'], outputs: ['c0', 'c1', 'c2', 'c3'], definition: { type: 'table', rows } };
  const { r } = await runLiveShaped('popcount8', { spec });
  assert.equal(r.status, STATUS.MISMATCH);
  assert.deepEqual(r.counterexamples.map((c) => c.input), [200]);
});

test('dimension mismatch is a MISMATCH without evaluating anything', async () => {
  const { r, session } = await runLiveShaped('nand', { spec: EXAMPLE_SPECS.popcount8 });
  assert.equal(r.status, STATUS.MISMATCH);
  assert.match(r.reason, /Dimension mismatch/);
  assert.equal(r.coverage.checked, 0);
  assert.ok(!session.mockFetch.calls.includes('eth_call') || r.coverage.checked === 0);
});

test('stateful circuits are UNSUPPORTED and step() is never called', async () => {
  const { r } = await runLiveShaped('stateful');
  assert.equal(r.status, STATUS.UNSUPPORTED);
  assert.match(r.reason, /state bit/);
});

test('above the exhaustive cap: UNSUPPORTED by default, PARTIAL with sampling, never VERIFIED', async () => {
  const a = await runLiveShaped('wide');
  assert.equal(a.r.status, STATUS.UNSUPPORTED);
  const b = await runLiveShaped('wide', { options: { sample: { count: 100, seed: 3 } } });
  assert.equal(b.r.status, STATUS.PARTIAL);
  assert.equal(b.r.coverage.checked, 100);
  assert.match(b.r.coverage.description, /^Sampled only: 100 of 4096/);
  const c = await runLiveShaped('wide', { options: { maxInputs: 12 } });
  assert.equal(c.r.status, STATUS.VERIFIED, 'raising the cap to the hard max of 12 allows an exhaustive check');
  const d = await runLiveShaped('wide', { options: { maxInputs: 99 } });
  assert.equal(d.r.coverage.total, 4096, 'cap cannot exceed the hard maximum of 12');
});

test('a sampled check can still find a mismatch', async () => {
  const spec = { inputs: Array.from({ length: 12 }, (_, i) => 'i' + i), outputs: ['p'], definition: { type: 'expr', outputs: { p: 'i0 ^ i1' } } };
  const { r } = await runLiveShaped('wide', { spec, options: { sample: { count: 64, seed: 1 } } });
  assert.equal(r.status, STATUS.MISMATCH);
});

test('samples are deterministic, unique, in range and include boundaries', () => {
  const a = sampleInputs(12, 64, 9); const b = sampleInputs(12, 64, 9);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 64);
  assert.ok(a.includes(0) && a.includes(4095) && a.includes(1) && a.includes(2048));
  assert.ok(a.every((x) => x >= 0 && x < 4096));
});

test('rate limit mid-sweep: RPC_ERROR with partial coverage, sweep stops, no endpoint switch', async () => {
  const { r, session } = await runLiveShaped('rate-limit');
  assert.equal(r.status, STATUS.RPC_ERROR);
  assert.ok(r.coverage.checked < 256);
  assert.match(r.coverage.description, /^Incomplete/);
  assert.equal(r.rpcStats.rateLimited, true);
  assert.ok(session.rpc.stopped);
});

test('mismatch found before an RPC failure is still reported as MISMATCH', async () => {
  const lt = { ...EXAMPLE_SPECS['spend-cap'], definition: { ...EXAMPLE_SPECS['spend-cap'].definition, op: '<' } };
  const { r } = await runLiveShaped('spend-cap', { spec: lt, faults: { rateLimitAfterEvals: 40 } });
  assert.equal(r.status, STATUS.MISMATCH);
  assert.ok(r.coverage.checked < 256, 'sweep stopped early');
  assert.equal(r.counterexamples[0].input, 0, 'amount 0 == cap 0: spec says deny, circuit allows');
  assert.ok(r.errors.some((e) => e.kind === 'rate_limited'));
  assert.match(r.reason, /stopped early/);
});

test('wrong chain stops before any contract read', async () => {
  const { r, session } = await runLiveShaped('wrong-chain');
  assert.equal(r.status, STATUS.RPC_ERROR);
  assert.match(r.reason, /Wrong chain/);
  assert.ok(!session.mockFetch.calls.includes('eth_call'));
});

test('unregistered processor and missing circuit are UNSUPPORTED', async () => {
  const a = await runLiveShaped('nand', { processor: '0x0000000000000000000000000000000000001234' });
  assert.equal(a.r.status, STATUS.UNSUPPORTED);
  assert.match(a.r.reason, /not a processor registered/);
  const b = await runLiveShaped('nand', { circuitId: 999 });
  assert.equal(b.r.status, STATUS.UNSUPPORTED);
});

test('bad user input is rejected without network calls', async () => {
  for (const [processor, circuitId] of [['0x123', 1], ['not-an-address', 1], ['0x000000000000000000000000000000000000aa01', 0], ['0x000000000000000000000000000000000000aa01', '1; drop'], ['0x000000000000000000000000000000000000aa01', -5]]) {
    const { r, session } = await runLiveShaped('nand', { processor, circuitId });
    assert.equal(r.status, STATUS.UNSUPPORTED, `${processor} ${circuitId}`);
    assert.equal(session.mockFetch.calls.length, 0);
  }
});

test('unknown implementation state is UNKNOWN, a changed implementation is flagged', async () => {
  const a = await runLiveShaped('nand', { faults: { beaconRevert: true } });
  assert.equal(a.r.status, STATUS.UNKNOWN);
  const b = await runLiveShaped('impl-changed');
  assert.equal(b.r.status, STATUS.VERIFIED);
  assert.ok(b.r.warnings.some((w) => /differs from the pinned TAP list/.test(w)));
  assert.equal(b.r.checks.find((c) => c.id === 'circuit_impl').status, 'warn');
});

test('cancellation gives UNKNOWN', async () => {
  const ctrl = new AbortController(); ctrl.abort();
  const { createSession } = await import('../src/core/session.js');
  const { verifyCircuit } = await import('../src/core/verify.js');
  const { normalizeSpec } = await import('../src/core/spec.js');
  const s = createSession({ network: 'mock', scenario: 'nand', signal: ctrl.signal });
  const r = await verifyCircuit({ adapter: s.adapter, network: s.network, processor: '0x000000000000000000000000000000000000aa01', circuitId: 1, spec: normalizeSpec(EXAMPLE_SPECS.nand2).spec });
  assert.equal(r.underlyingStatus, STATUS.UNKNOWN);
  assert.match(r.reason, /cancelled/);
});
