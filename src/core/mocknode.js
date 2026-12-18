// MOCK ONLY. A fake JSON-RPC node that answers the same read calls the live adapter makes,
// from local fixtures. Used by mock mode and by tests, so mock mode exercises the real
// RPC client, ABI encoding/decoding and verifier code paths. Nothing here touches a blockchain.
//
// Fixture circuits:
//   #1 nand        TAP-02 vectors.json "nand" (constructed)
//   #2 xor2        constructed (4 NANDs)
//   #3 popcount8   TAP-02 vectors.json "popcount8_3151": bytes recorded by the TAP authors from
//                  BNB Smart Chain circuit #3151, replayed here. Not a live read.
//   #4 toggle      TAP-02 vectors.json "toggle" (1 LATCH, stateful)
//   #5 spend_cap   constructed: allow = amount(4 bit) <= cap(4 bit)
//   #6 parity12    constructed: 12 inputs, above the default exhaustive cap

import { encodeBytesPairReturn, encodeBytesReturn, encodeRevert, encodeStringReturn, encodeWordsReturn } from './abi.js';
import { hexToBytes } from './hex.js';
import { NETWORKS } from './networks.js';
import { beat, load, pack, unpack } from './tap02.js';

export const MOCK_PROCESSOR = '0x000000000000000000000000000000000000aa01';
export const MOCK_PROCESSOR_NAME = 'MockFixtures (not a real processor)';
export const MOCK_OWNER = '0x000000000000000000000000000000000000beef';
// Fake processor bytecode = ASCII "mMOCK-PROCESSOR"; networks.mock.processorCodeHash = keccak256 of it.
export const MOCK_PROCESSOR_CODE = '0x6d4d4f434b2d50524f434553534f52';
export const MOCK_PROCESSOR_CODE_HASH = '0x13950a48845a421e138936465fd68c9b4f3d6be066a03ee4259f6f9cb9fe6182';

/** Small NAND builder for constructed fixtures. */
function builder(nIn) {
  const gates = [];
  let next = 2 + nIn;
  const nand = (a, b) => { gates.push([a, b]); return next++; };
  const not = (a) => nand(a, a);
  const and = (a, b) => not(nand(a, b));
  const or = (a, b) => nand(not(a), not(b));
  const xor = (a, b) => { const n = nand(a, b); return nand(nand(a, n), nand(b, n)); };
  const input = (i) => 2 + i;
  const bytes = (outs) => {
    // Outputs must be the last nOut signals: append buffer copies (NOT NOT) of each listed output.
    outs.forEach((o) => not(not(o)));
    const b = new Uint8Array(gates.length * 7);
    gates.forEach(([a, c], k) => { b.set([0, a >> 16, (a >> 8) & 255, a & 255, c >> 16, (c >> 8) & 255, c & 255], k * 7); });
    return b;
  };
  return { nand, not, and, or, xor, input, bytes };
}

function xor2Bytes() {
  // y = NAND(NAND(a, NAND(a,b)), NAND(b, NAND(a,b))): 4 gates, last signal is the output.
  return hexToBytes('0x' + ['00000002000003', '00000002000004', '00000003000004', '00000005000006'].join(''));
}

function spendCapBytes() {
  // allow = amount <= cap, amount = pins 0..3, cap = pins 4..7 (unsigned, LSB first).
  // amount <= cap  <=>  not (amount > cap). Compute gt from MSB down.
  const b = builder(8);
  const a = [0, 1, 2, 3].map(b.input); const c = [4, 5, 6, 7].map(b.input);
  let gt = null; let eq = null;
  for (let i = 3; i >= 0; i--) {
    const ai_gt = b.and(a[i], b.not(c[i]));
    const ai_eq = b.not(b.xor(a[i], c[i]));
    if (gt === null) { gt = ai_gt; eq = ai_eq; } else { gt = b.or(gt, b.and(eq, ai_gt)); eq = b.and(eq, ai_eq); }
  }
  b.not(gt); // last signal = allow
  return b.bytes([]);
}

function parity12Bytes() {
  const b = builder(12);
  let p = b.input(0);
  for (let i = 1; i < 12; i++) p = b.xor(p, b.input(i));
  b.not(b.not(p));
  return b.bytes([]);
}

const V = {
  nand: '0x00000002000003',
  popcount8: '0x000000020000030000000200000a0000000300000a0000000b00000c0000000d0000040000000d00000e0000000400000e0000000f0000100000000a00000e000000050000060000000500001300000006000013000000140000150000001600000700000016000017000000070000170000001800001900000013000017000000080000090000000800001c0000000900001c0000001d00001e0000001c00001c0000001100001a000000110000210000001a000021000000220000230000002400001f000000240000250000001f00002500000026000027000000210000250000001200001b0000001200002a0000001b00002a0000002b00002c0000002d0000200000002d00002e0000002000002e0000002f0000300000002a00002e00000029000031000000290000330000003100003300000034000035000000330000330000003200003700000032000038000000370000380000003900003a0000003800003800000026000027000000340000350000003900003a00000038000038',
  toggle: '0x0100000700000003000002000000030000040000000200000400000005000006',
};

export function fixtureCircuits() {
  const mk = (bytes, nIn, nOut, label, source) => {
    const c = load(bytes, nIn, nOut);
    return { bytes, nIn, nOut, nState: c.nState, gateCount: c.nGates, circuit: c, label, source };
  };
  return new Map([
    [1, mk(hexToBytes(V.nand), 2, 1, 'nand', 'TAP-02 vectors.json "nand" (constructed)')],
    [2, mk(xor2Bytes(), 2, 1, 'xor2', 'constructed for TapeMind')],
    [3, mk(hexToBytes(V.popcount8), 8, 4, 'popcount8 (#3151 bytes)', 'TAP-02 vectors.json "popcount8_3151": bytes recorded by the TAP authors from BNB Smart Chain circuit #3151; replayed locally, not a live read')],
    [4, mk(hexToBytes(V.toggle), 1, 1, 'toggle (1 LATCH)', 'TAP-02 vectors.json "toggle" (constructed)')],
    [5, mk(spendCapBytes(), 8, 1, 'spend_cap (amount <= cap)', 'constructed for TapeMind')],
    [6, mk(parity12Bytes(), 12, 1, 'parity12', 'constructed for TapeMind')],
  ]);
}

/** Named demo scenarios: circuit, spec and fault injection. */
export const MOCK_SCENARIOS = Object.freeze({
  nand: { circuitId: 1, spec: 'NAND2', title: 'NAND gate vs NAND2 spec (expect match)' },
  'xor-vs-and': { circuitId: 2, spec: 'AND2', title: 'XOR circuit labelled AND2 (expect mismatch + counterexamples)' },
  popcount8: { circuitId: 3, spec: 'POPCOUNT8', title: 'Recorded #3151 popcount bytes vs POPCOUNT8 (expect match)' },
  'spend-cap': { circuitId: 5, spec: 'spend-cap', title: '4-bit spending-cap comparator (expect match)' },
  stateful: { circuitId: 4, spec: 'NOT', title: 'Stateful LATCH circuit (expect UNSUPPORTED)' },
  wide: { circuitId: 6, spec: 'parity12', title: '12-input circuit above the exhaustive cap (expect UNSUPPORTED, or PARTIAL with sampling)' },
  'rate-limit': { circuitId: 3, spec: 'POPCOUNT8', faults: { rateLimitAfterEvals: 40 }, title: 'RPC rate limit during the sweep (expect RPC ERROR)' },
  'rpc-down': { circuitId: 1, spec: 'NAND2', faults: { down: true }, title: 'RPC unreachable (expect RPC ERROR)' },
  'wrong-chain': { circuitId: 1, spec: 'NAND2', faults: { chainId: 1 }, title: 'Node reports a different chain ID (expect RPC ERROR)' },
  'malformed-eval': { circuitId: 1, spec: 'NAND2', faults: { malformedEvalAt: 2 }, title: 'Malformed eval() return data (expect RPC ERROR)' },
  'netlist-differs': { circuitId: 3, spec: 'POPCOUNT8', faults: { netlistTamper: true }, title: 'eval() matches spec but stored netlist simulates differently (expect UNKNOWN)' },
  'impl-changed': { circuitId: 1, spec: 'NAND2', faults: { beaconImplementation: '0x000000000000000000000000000000000000dead' }, title: 'Circuit implementation differs from the pinned list (expect warning)' },
  stale: { circuitId: 1, spec: 'NAND2', faults: { staleSeconds: 3600 }, title: 'Node is an hour behind (expect UNKNOWN)' },
});

/**
 * Create a fake fetch() implementing a JSON-RPC node over the fixtures.
 * faults: { chainId, down, rateLimitAfterEvals, malformedEvalAt, netlistTamper, beaconImplementation, beaconRevert, sealed,
 *           factoryImplementation, staleSeconds, evalOverride(id, x) -> outputs bytes, extraCircuits }
 */
export function createMockFetch({ faults = {}, now = () => Date.now(), startBlock = 1_000_000 } = {}) {
  const net = NETWORKS.mock;
  const circuits = fixtureCircuits();
  if (faults.extraCircuits) for (const [id, c] of faults.extraCircuits) circuits.set(id, c);
  const t0 = now();
  let evals = 0;
  const calls = [];
  const blockNow = () => startBlock + Math.floor((now() - t0) / 1000);

  function handle(req) {
    const { id, method, params = [] } = req;
    const ok = (result) => ({ jsonrpc: '2.0', id, result });
    const err = (code, message, data) => ({ jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } });
    const revert = (reason) => err(3, `execution reverted: ${reason}`, encodeRevert(reason));
    calls.push(method);
    switch (method) {
      case 'eth_chainId': return ok('0x' + (faults.chainId ?? net.chainId).toString(16));
      case 'eth_blockNumber': return ok('0x' + blockNow().toString(16));
      case 'eth_getBlockByNumber': {
        const n = params[0] === 'latest' ? blockNow() : Number(BigInt(params[0]));
        const ts = Math.floor(now() / 1000) - (faults.staleSeconds ?? 0) - Math.max(0, blockNow() - n);
        return ok({ number: '0x' + n.toString(16), timestamp: '0x' + ts.toString(16), hash: '0x' + n.toString(16).padStart(64, 'b') });
      }
      case 'eth_getStorageAt': {
        const [addr] = params;
        if (addr.toLowerCase() === net.factory) return ok('0x' + (faults.factoryImplementation ?? net.factoryImplementation).slice(2).padStart(64, '0'));
        return ok('0x' + '0'.repeat(64));
      }
      case 'eth_getCode': {
        const [addr] = params;
        if (addr.toLowerCase() === MOCK_PROCESSOR) return ok(faults.processorCode ?? MOCK_PROCESSOR_CODE);
        return ok('0x');
      }
      case 'eth_call': {
        const [{ to, data }] = params;
        const target = to.toLowerCase();
        const sel = data.slice(0, 10);
        const args = data.slice(10);
        const word = (i) => BigInt('0x' + args.slice(i * 64, (i + 1) * 64));
        if (target === net.factory) {
          if (sel === '0x5f5a364f') return ok(encodeWordsReturn([('0x' + args.slice(24, 64)) === MOCK_PROCESSOR ? 1 : 0]));
          if (sel === '0xa94da8a7') return ok(encodeWordsReturn([1]));
          if (sel === '0x631f9852') return ok(encodeWordsReturn([faults.sealed ? 1 : 0]));
          if (sel === '0x8da5cb5b') return ok(encodeWordsReturn([0x0f0f]));
          return revert('mock: unknown factory function');
        }
        if (target === net.circuitBeacon) {
          if (sel === '0x5c60da1b') { if (faults.beaconRevert) return revert('beacon unavailable (mock)'); return ok('0x' + (faults.beaconImplementation ?? net.circuitImplementation).slice(2).padStart(64, '0')); }
          return revert('mock: unknown beacon function');
        }
        if (target !== MOCK_PROCESSOR) return ok('0x');
        if (sel === '0x06fdde03') return ok(encodeStringReturn(MOCK_PROCESSOR_NAME));
        if (sel === '0x61b8ce8c') return ok(encodeWordsReturn([circuits.size + 1]));
        const cid = Number(word(0));
        const c = circuits.get(cid);
        if (sel === '0x6352211e') return c ? ok(encodeWordsReturn([BigInt(MOCK_OWNER)])) : revert('ERC721: invalid token ID');
        if (!c) return revert('no circuit');
        if (sel === '0x084d60f1') return ok(encodeWordsReturn([c.nIn, c.nOut, c.nState, c.gateCount]));
        if (sel === '0x3fc4be56') {
          let b = c.bytes;
          if (faults.netlistTamper) { b = b.slice(); const last = b.length - 7; b[last + 6] = (b[last + 6] === 2 ? 3 : 2); }
          return ok(encodeBytesReturn(b));
        }
        if (sel === '0x934d06ea') {
          evals++;
          if (faults.rateLimitAfterEvals !== undefined && evals > faults.rateLimitAfterEvals) return { _http: 429 };
          if (c.nState > 0) return revert('has latch: use step');
          const off = Number(word(1)) * 2;
          const len = Number(BigInt('0x' + args.slice(off, off + 64)));
          const inBytes = hexToBytes('0x' + args.slice(off + 64, off + 64 + len * 2));
          if (faults.malformedEvalAt !== undefined && evals - 1 === faults.malformedEvalAt) return ok('0x1234');
          const x = unpack(inBytes, c.nIn);
          const out = faults.evalOverride?.(cid, x) ?? pack(beat(c.circuit, [], x).outputs);
          return ok(encodeBytesReturn(out));
        }
        if (sel === '0xe8281a1a') return ok(encodeBytesPairReturn(new Uint8Array(0), new Uint8Array(0)));
        return revert('mock: unknown processor function');
      }
      default: return err(-32601, `method ${method} not supported by mock node`);
    }
  }

  async function mockFetch(url, init) {
    if (faults.down) throw new TypeError('fetch failed (mock: node unreachable)');
    const body = JSON.parse(init.body);
    const reqs = Array.isArray(body) ? body : [body];
    const resps = reqs.map(handle);
    if (resps.some((r) => r._http === 429)) return { ok: false, status: 429, json: async () => ({}) };
    const payload = Array.isArray(body) ? resps : resps[0];
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) };
  }
  mockFetch.calls = calls;
  mockFetch.circuits = circuits;
  return mockFetch;
}

