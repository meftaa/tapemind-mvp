// Builds the read-only RPC client + TapeOut adapter for a network. Mock mode swaps fetch for the
// in-memory fake node; everything else (client, adapter, verifier) runs the same code path.

import { createRpcClient } from './rpc.js';
import { createTapeOutAdapter } from './adapter.js';
import { getNetwork } from './networks.js';
import { createMockFetch, MOCK_SCENARIOS } from './mocknode.js';

export function createSession({ network: key, rpcUrl, scenario, faults, fetchImpl, signal, timeoutMs, now, sleepImpl, rpcLimits } = {}) {
  const network = getNetwork(key);
  let mockFetch = null;
  let url = rpcUrl || network.defaultRpc;
  if (!network.live) {
    const sc = scenario ? MOCK_SCENARIOS[scenario] : null;
    if (scenario && !sc) throw new Error(`unknown mock scenario '${scenario}'. Known: ${Object.keys(MOCK_SCENARIOS).join(', ')}`);
    mockFetch = createMockFetch({ faults: { ...(sc?.faults ?? {}), ...(faults ?? {}) }, now });
    url = network.defaultRpc;
    fetchImpl = mockFetch;
  } else if (String(url).startsWith('mock://')) {
    throw new Error('A live network cannot use a mock:// RPC URL.');
  }
  const limits = { ...network.rpcLimits, ...(rpcLimits ?? {}) };
  const rpc = createRpcClient({ url, fetchImpl, signal, timeoutMs, now, sleepImpl, minGapMs: limits.minGapMs, batchSize: limits.batchSize, maxCalls: limits.maxCalls });
  const adapter = createTapeOutAdapter(rpc, network);
  return { network, rpc, adapter, mockFetch };
}
