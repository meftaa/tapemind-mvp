import { normalizeAddress, parseUint, toQuantity } from './hex.js';
import { keccak256 } from './keccak.js';
import { createSession } from './session.js';
import { NETWORKS } from './networks.js';

export function checkedAddress(value) {
  const normalized = normalizeAddress(value);
  const body = value.trim().slice(2);
  if (/^0+$/.test(body)) throw Error('Zero address');
  if (/[a-f]/.test(body) && /[A-F]/.test(body)) {
    const h = keccak256(normalized.slice(2)).slice(2);
    const checksum = [...normalized.slice(2)]
      .map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c))
      .join('');
    if (checksum !== body) throw Error('Address checksum mismatch');
  }
  return normalized;
}
export function checkHeader(b, n) {
  if (
    !Number.isSafeInteger(n) ||
    n < 1 ||
    b?.number !== n ||
    !/^0x[0-9a-f]{64}$/i.test(b.hash) ||
    /^0x0+$/i.test(b.hash) ||
    !Number.isSafeInteger(b.timestamp) ||
    b.timestamp < 1 ||
    b.timestamp > Date.now() / 1000 + 5
  )
    throw Error('Invalid block header');
  return b;
}
export async function lookup({ network, address, id, signal, fetchImpl }) {
  const processor = checkedAddress(address);
  const circuitId = String(id ?? '').trim()
    ? parseUint(String(id).trim(), { min: 1 })
    : null;
  if (!['bsc', 'xlayer'].includes(network))
    throw Error('Select a live network');
  const { adapter, network: n } = createSession({ network, signal, fetchImpl });
  if ((await adapter.chainId()) !== n.chainId) throw Error('Unexpected chain');
  const number = await adapter.blockNumber();
  const block = checkHeader(await adapter.block(number), number);
  if (Date.now() / 1000 - block.timestamp > n.staleAfterSeconds)
    throw Error('Stale RPC head');
  const tag = toQuantity(number);
  const codeHash = await adapter.codeHash(processor, tag);
  const registered = !!codeHash && (await adapter.isCPU(processor, tag));
  const data = {
    network: n.name,
    chainId: n.chainId,
    processor,
    block,
    registered,
    codeHash,
    circuitId,
    info: null,
  };
  if (registered && circuitId !== null) {
    try {
      data.info = await adapter.circuitInfo(processor, circuitId, tag);
    } catch (e) {
      if (e.kind !== 'revert') throw e;
      data.reverted = true;
    }
  }
  if (checkHeader(await adapter.block(number), number).hash !== block.hash)
    throw Error('Block changed. Discarded.');
  return data;
}
// Header corroboration is separate from circuit verification.
export async function confirmHeader(report, { signal, fetchImpl } = {}) {
  if (
    report?.mode !== 'live' ||
    report.result?.status !== 'VERIFIED_AGAINST_SPEC'
  )
    throw Error('No verified report');
  const { key, block, reportedChainId, rpc } = report.chain;
  const n = NETWORKS[key];
  if (!n?.live || reportedChainId !== n.chainId) throw Error('Unknown network');
  const url =
    key === 'bsc' && rpc === n.defaultRpc
      ? 'https://bsc-rpc.publicnode.com'
      : n.defaultRpc;
  const { adapter } = createSession({
    network: key,
    rpcUrl: url,
    signal,
    fetchImpl,
  });
  if ((await adapter.chainId()) !== n.chainId) throw Error('Chain mismatch');
  const actual = checkHeader(await adapter.block(block.number), block.number);
  if (actual.hash !== block.hash || actual.timestamp !== block.timestamp)
    throw Error('Block mismatch');
  return {
    url,
    number: block.number,
    hash: block.hash,
    sameSource: rpc === url,
  };
}
