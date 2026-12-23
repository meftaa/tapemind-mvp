// Read-only watcher. Each run reads a handful of values at one pinned block and compares them with
// a baseline (normally taken from a verification report). It never acts: no rerouting, no pausing,
// no transactions. Its overall state is OK / WARNING / FAIL / UNKNOWN; it never says PASS or "safe".

import { sha256Hex, toQuantity, normalizeAddress, parseUint } from './hex.js';

export const WATCH_STATES = Object.freeze(['OK', 'WARNING', 'FAIL', 'UNKNOWN', 'NOT_OBSERVABLE']);
export const WATCH_LIMITS = Object.freeze({ minIntervalSec: 30, defaultIntervalSec: 60, maxBackoffSec: 900 });

/** Things a release gate would want to watch that this MVP cannot observe. Listed so nobody assumes they are covered. */
export const NOT_OBSERVED = Object.freeze([
  { id: 'wallet_permissions', label: 'Agent wallet permissions and token approvals', detail: 'Not checked. TapeMind does not know which wallet or contracts your agent uses.' },
  { id: 'spending_limits', label: 'Spending limits actually enforced on-chain', detail: 'Not checked. A circuit that computes a cap does not prove any wallet enforces it.' },
  { id: 'input_feeds', label: 'Freshness and truth of the data fed into the circuit (oracles, relays, agents)', detail: 'Not observable from the circuit. The circuit only sees the bits it is given.' },
  { id: 'tx_outcomes', label: 'Outcomes of transactions that used this circuit', detail: 'Not checked. eth_getLogs history scanning is not part of this MVP (and is disabled on the default BNB Chain endpoints).' },
]);

const rank = { OK: 0, NOT_OBSERVABLE: 0, WARNING: 1, UNKNOWN: 2, FAIL: 3 };

export function overallOf(checks) {
  let worst = 'OK';
  for (const c of checks) if (rank[c.state] > rank[worst]) worst = c.state;
  return worst;
}

/**
 * One watch pass.
 * @param {object} p { adapter, network, target: { processor, circuitId }, baseline?, previous?, now? }
 * baseline: { netlistSha256, circuitInfo, circuitImplementation, factoryImplementation, processorCodeHash }
 * previous: the observed snapshot of the last pass (for block progress).
 */
export async function runWatchChecks(p) {
  const now = (p.now ?? Date.now)();
  const { adapter, network } = p;
  const checks = [];
  const add = (id, label, state, detail) => checks.push({ id, label, state, detail });
  const observed = { at: new Date(now).toISOString() };
  const base = p.baseline ?? {};
  let processor, circuitId;
  try {
    processor = normalizeAddress(p.target.processor);
    circuitId = parseUint(p.target.circuitId, { name: 'circuit ID', min: 1, max: 2 ** 53 - 1 });
  } catch (e) {
    add('input', 'Watch target', 'FAIL', e.message);
    return finish();
  }

  function finish(rateLimited = false) {
    for (const n of NOT_OBSERVED) add(n.id, n.label, 'NOT_OBSERVABLE', n.detail);
    return { mode: network.live ? 'live' : 'mock', network: network.key, target: { processor, circuitId }, at: observed.at, overall: overallOf(checks), checks, observed, rateLimited, rpcStats: { ...adapter.rpc.stats } };
  }
  const isRate = (e) => e?.kind === 'rate_limited';

  // 1. RPC health and chain identity
  let blockTag;
  try {
    const t0 = (p.now ?? Date.now)();
    const chainId = await adapter.chainId();
    const latency = (p.now ?? Date.now)() - t0;
    if (chainId !== network.chainId) {
      add('rpc_health', 'RPC health and chain ID', 'FAIL', `node reports chain ${chainId}, expected ${network.chainId}`);
      add('block_freshness', 'Block freshness', 'UNKNOWN', 'not read: wrong chain');
      return finish();
    }
    add('rpc_health', 'RPC health and chain ID', 'OK', `chain ${chainId}, responded in ${latency} ms`);
    const bn = await adapter.blockNumber();
    const block = await adapter.block(bn);
    blockTag = toQuantity(bn);
    observed.blockNumber = block.number; observed.blockTimestamp = block.timestamp;
    const age = Math.floor(now / 1000) - block.timestamp;
    const limit = network.staleAfterSeconds;
    add('block_freshness', 'Block freshness', age > limit ? 'FAIL' : age > limit / 2 ? 'WARNING' : 'OK', `latest block ${block.number} is ${Math.max(age, 0)}s old (limit ${limit}s)`);
    if (p.previous?.blockNumber !== undefined) {
      const advanced = block.number > p.previous.blockNumber;
      add('block_progress', 'Block height advancing', advanced ? 'OK' : (block.number < p.previous.blockNumber ? 'FAIL' : 'WARNING'),
        advanced ? `advanced from ${p.previous.blockNumber} to ${block.number}` : `${block.number} vs ${p.previous.blockNumber} at the last check`);
    }
  } catch (e) {
    add('rpc_health', 'RPC health and chain ID', isRate(e) ? 'FAIL' : 'UNKNOWN', `${e.kind ?? 'error'}: ${e.message}`);
    return finish(isRate(e));
  }

  const read = async (id, label, fn) => {
    try { return await fn(); }
    catch (e) {
      add(id, label, e.kind === 'revert' ? 'FAIL' : 'UNKNOWN', `${e.kind ?? 'error'}: ${e.message}`);
      if (isRate(e)) throw e;
      return undefined;
    }
  };
  try {
    // 2. Registration and upgrade state
    const reg = await read('factory_registration', 'Processor registered with the factory', () => adapter.isCPU(processor, blockTag));
    if (reg !== undefined) add('factory_registration', 'Processor registered with the factory', reg ? 'OK' : 'FAIL', `isCPU = ${reg}`);
    const sealed = await read('factory_seal', 'Factory seal flag', () => adapter.factoryIsSealed(blockTag));
    if (sealed !== undefined) add('factory_seal', 'Factory seal flag', sealed ? 'OK' : 'WARNING', sealed ? 'Seal flag set' : 'Factory unsealed. Upgrade authority requires separate evidence.');
    const cmp = (id, label, value, pinned, baseVal) => {
      observed[id] = value;
      if (value === undefined) return;
      const vs = baseVal ?? pinned;
      if (value === vs) add(id, label, 'OK', `${value} (matches ${baseVal ? 'baseline' : 'pinned TAP list'})`);
      else add(id, label, baseVal ? 'FAIL' : 'WARNING', `${value} differs from ${baseVal ? 'baseline' : 'pinned TAP list'} ${vs}`);
    };
    cmp('factoryImplementation', 'Factory implementation', await read('factoryImplementation', 'Factory implementation', () => adapter.implementationSlot(network.factory, blockTag)), network.factoryImplementation, base.factoryImplementation);
    if (network.key === 'bsc') {
      const owner = await read('beacon_owner','Beacon owner',()=>adapter.beaconOwner(blockTag));
      observed.beaconOwner = owner;
      if (owner !== undefined) {
        const prior = base.beaconOwner ?? base.report?.implementation?.beaconOwner;
        add('beacon_owner','Beacon owner',prior && owner !== prior ? 'FAIL' : owner === network.factory ? 'OK' : 'WARNING',owner + ' · TAP-10 expects ' + network.factory);
      }
      if (observed.factoryImplementation && base.factoryImplementation && observed.factoryImplementation !== network.factoryImplementation)
        add('factory_pin','Published factory pin','WARNING','Implementation differs from '+network.factoryImplementation+' even if unchanged from baseline.');
    }
    cmp('circuitImplementation', 'Circuit implementation (beacon)', await read('circuitImplementation', 'Circuit implementation (beacon)', () => adapter.beaconImplementation(blockTag)), network.circuitImplementation, base.circuitImplementation);
    cmp('processorCodeHash', 'Processor proxy code hash', await read('processorCodeHash', 'Processor proxy code hash', () => adapter.codeHash(processor, blockTag)), network.processorCodeHash, base.processorCodeHash);

    // 3. Circuit metadata and netlist hash vs baseline
    const info = await read('circuit_info', 'Circuit dimensions', () => adapter.circuitInfo(processor, circuitId, blockTag));
    if (info) {
      observed.circuitInfo = info;
      const b = base.circuitInfo;
      const same = b && ['nIn', 'nOut', 'nState', 'gateCount'].every((k) => b[k] === info[k]);
      add('circuit_info', 'Circuit dimensions', !b ? 'WARNING' : same ? 'OK' : 'FAIL', `${info.nIn} in / ${info.nOut} out / ${info.nState} state / ${info.gateCount} gates${!b ? ' (no baseline: run a verification first)' : same ? ' (matches baseline)' : ' (CHANGED since baseline)'}`);
    }
    const bytes = await read('netlist_hash', 'Netlist hash', () => adapter.netlist(processor, circuitId, blockTag));
    if (bytes) {
      const h = await sha256Hex(bytes);
      observed.netlistSha256 = h;
      add('netlist_hash', 'Netlist hash', !base.netlistSha256 ? 'WARNING' : h === base.netlistSha256 ? 'OK' : 'FAIL', `${h}${!base.netlistSha256 ? ' (no baseline)' : h === base.netlistSha256 ? ' (matches baseline)' : ' (CHANGED since baseline)'}`);
    }
    // 4. Can it be re-verified with this tool?
    if (info) {
      const ok = info.nState === 0;
      add('reverify_available', 'Re-verification available', ok ? 'OK' : 'WARNING', ok ? 'combinational circuit: re-run Verify to re-check behaviour at the latest block' : 'stateful circuit: not supported by this verifier');
    }
    return finish();
  } catch (e) {
    return finish(true);
  }
}

/**
 * Polling scheduler with conservative interval and exponential backoff.
 * runOnce() -> Promise<watch result>. Stops on rate limiting and waits for a manual resume.
 * Uses one endpoint only; it never rotates RPC URLs.
 */
export function createWatcher({ runOnce, intervalSec = WATCH_LIMITS.defaultIntervalSec, onResult = () => {}, onState = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const interval = Math.max(WATCH_LIMITS.minIntervalSec, Number(intervalSec) || WATCH_LIMITS.defaultIntervalSec);
  let timer = null;
  let failures = 0;
  let state = 'idle';
  let stopReason = null;
  let previous = null;
  const set = (s, reason = null) => { state = s; stopReason = reason; onState({ state, reason, failures, nextDelaySec: nextDelay() }); };
  const nextDelay = () => Math.min(WATCH_LIMITS.maxBackoffSec, interval * 2 ** failures);

  async function tick() {
    timer = null;
    if (state !== 'running') return;
    let res;
    try { res = await runOnce(previous); }
    catch (e) { res = { overall: 'UNKNOWN', checks: [{ id: 'watcher', label: 'Watcher run', state: 'UNKNOWN', detail: e.message }], rateLimited: e?.kind === 'rate_limited', at: new Date().toISOString() }; }
    if (state !== 'running') return;
    if (res.observed?.blockNumber !== undefined) previous = res.observed;
    const rpcTrouble = res.checks.some((c) => c.id === 'rpc_health' && c.state !== 'OK');
    failures = rpcTrouble ? failures + 1 : 0;
    onResult({ ...res, failures, nextDelaySec: res.rateLimited ? null : nextDelay() });
    if (res.rateLimited) { set('stopped', 'The RPC endpoint rate-limited the watcher. Polling stopped; resume manually later. TapeMind does not switch endpoints.'); return; }
    timer = setTimer(tick, nextDelay() * 1000);
  }
  return {
    get state() { return state; },
    get stopReason() { return stopReason; },
    get intervalSec() { return interval; },
    start() { if (state === 'running') return; failures = 0; set('running'); timer = setTimer(tick, 0); },
    stop(reason = 'Stopped by user.') { if (timer) clearTimer(timer); timer = null; set('stopped', reason); },
  };
}
