import { createSession } from './session.js';
import { checkHeader } from './public-inspector.js';
import { NETWORKS } from './networks.js';
import { toQuantity, canonicalJson } from './hex.js';

export async function inspectFactory({ signal, fetchImpl } = {}) {
  const n = NETWORKS.bsc;
  const urls = [n.defaultRpc, 'https://bsc-rpc.publicnode.com'];
  const nodes = urls.map(
    (rpcUrl) =>
      createSession({ network: 'bsc', rpcUrl, signal, fetchImpl }).adapter,
  );
  const heights = await Promise.all(
    nodes.map(async (a) => {
      if ((await a.chainId()) !== 56) throw Error('Chain mismatch');
      return a.blockNumber();
    }),
  );
  const number = Math.min(...heights) - 10;
  if (!Number.isSafeInteger(number) || number < 1) throw Error('Bad height');
  const tag = toQuantity(number);
  const [left, right] = await Promise.all(
    nodes.map(async (a) => {
      const block = checkHeader(await a.block(number), number);
      if (Date.now() / 1000 - block.timestamp > n.staleAfterSeconds)
        throw Error('Stale provider');
      const implementation = await a.implementationSlot(n.factory, tag);
      const runtime = await a.codeHash(implementation, tag);
      if (!runtime) throw Error('Missing implementation code');
      const sealed = await a.factoryIsSealed(tag);
      const owner = await a.beaconOwner(tag);
      const circuit = await a.beaconImplementation(tag);
      if (
        canonicalJson(checkHeader(await a.block(number), number)) !==
        canonicalJson(block)
      )
        throw Error('Header changed');
      return { block, implementation, runtime, sealed, owner, circuit };
    }),
  );
  if (canonicalJson(left) !== canonicalJson(right))
    throw Error('Public nodes disagree');
  const checks = {
    factoryPin: left.implementation === n.factoryImplementation,
    seal: left.sealed,
    beaconOwner: left.owner === n.factory,
    circuitPin: left.circuit === n.circuitImplementation,
  };
  return {
    ...left,
    checks,
    urls,
    factory: n.factory,
    pin: n.factoryImplementation,
    beacon: n.circuitBeacon,
    circuitPin: n.circuitImplementation,
    chainId: 56,
    observedAt: new Date().toISOString(),
  };
}
