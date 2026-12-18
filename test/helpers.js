import { createSession } from '../src/core/session.js';
import { verifyCircuit } from '../src/core/verify.js';
import { MOCK_SCENARIOS, MOCK_PROCESSOR } from '../src/core/mocknode.js';
import { exampleSpec } from '../src/core/examples.js';
import { normalizeSpec } from '../src/core/spec.js';
import { NETWORKS } from '../src/core/networks.js';

export const noSleep = async () => {};

/** Run the verifier against the mock node. */
export async function runMock(scenario, { spec, faults, options = {}, circuitId, processor } = {}) {
  const sc = MOCK_SCENARIOS[scenario] ?? {};
  const s = createSession({ network: 'mock', scenario: MOCK_SCENARIOS[scenario] ? scenario : undefined, faults, sleepImpl: noSleep });
  const n = normalizeSpec(spec ?? exampleSpec(sc.spec));
  const r = await verifyCircuit({ adapter: s.adapter, network: s.network, processor: processor ?? MOCK_PROCESSOR, circuitId: circuitId ?? sc.circuitId, spec: n.spec, specWarnings: n.warnings, options });
  return { r, session: s };
}

/**
 * A "live-shaped" network over the mock node: identical code path, but network.live = true and
 * the chain/addresses of the mock. Used only to test the verdict logic that mock mode masks
 * as MOCK_DATA. It never touches a real chain.
 */
export async function runLiveShaped(scenario, opts = {}) {
  const sc = MOCK_SCENARIOS[scenario] ?? {};
  const s = createSession({ network: 'mock', scenario: MOCK_SCENARIOS[scenario] ? scenario : undefined, faults: opts.faults, sleepImpl: noSleep });
  const network = { ...NETWORKS.mock, live: true, key: 'test-live-shaped' };
  const n = normalizeSpec(opts.spec ?? exampleSpec(sc.spec));
  const r = await verifyCircuit({ adapter: s.adapter, network, processor: opts.processor ?? MOCK_PROCESSOR, circuitId: opts.circuitId ?? sc.circuitId, spec: n.spec, specWarnings: n.warnings, options: opts.options ?? {} });
  return { r, session: s };
}
