// TapeOut read-only adapter. The ONLY contract functions TapeMind calls are listed in FUNCTIONS,
// each with its signature, selector and source. test/adapter.test.js recomputes every selector
// with keccak256 and checks it. No state-changing function is encodable here.

import {
  decodeAddress, decodeBool, decodeBytes, decodeString, decodeUint, decodeWords, encodeCall, encAddress, encUint, MalformedDataError,
} from './abi.js';
import { hexToBytes, normalizeAddress, toQuantity } from './hex.js';
import { keccak256 } from './keccak.js';
import { RpcError } from './rpc.js';

export const FUNCTIONS = Object.freeze({
  cpuCount: { sig: 'cpuCount()', sel: '0xa94da8a7', on: 'factory', source: 'TAP-02 §6; TapeKit SPEC Appendix B.1' },
  isCPU: { sig: 'isCPU(address)', sel: '0x5f5a364f', on: 'factory', source: 'TapeKit SPEC Appendix B.1; TAP-02 §3 condition 6' },
  isSealed: { sig: 'isSealed()', sel: '0x631f9852', on: 'factory', source: 'TAP-02 Deployments; TAP-10 §13.8' },
  owner: { sig: 'owner()', sel: '0x8da5cb5b', on: 'factory or circuit beacon', source: 'TAP-02 Deployments; TAP-10 §13.8' },
  beaconImplementation: { sig: 'implementation()', sel: '0x5c60da1b', on: 'circuit beacon', source: 'TAP-02 Deployments ("implementation() must equal the circuit implementation"); TAP-10 §13.8' },
  name: { sig: 'name()', sel: '0x06fdde03', on: 'processor', source: 'TapeKit SPEC Appendix B.3' },
  ownerOf: { sig: 'ownerOf(uint256)', sel: '0x6352211e', on: 'processor', source: 'TapeKit SPEC Appendix B.3 (ERC-721)' },
  nextId: { sig: 'nextId()', sel: '0x61b8ce8c', on: 'processor', source: 'TAP-02 §6' },
  circuitInfo: { sig: 'circuitInfo(uint256)', sel: '0x084d60f1', on: 'processor', source: 'TAP-02 §6: returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)' },
  netlist: { sig: 'netlist(uint256)', sel: '0x3fc4be56', on: 'processor', source: 'TAP-02 §6: returns the netlist bytes of §2' },
  eval: { sig: 'eval(uint256,bytes)', sel: '0x934d06ea', on: 'processor', source: 'TAP-02 §6: packed outputs of one beat; reverts "has latch: use step" when nState > 0' },
});

/** ERC-1967 implementation slot: keccak256("eip1967.proxy.implementation") - 1 (checked in tests). */
export const ERC1967_IMPLEMENTATION_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';

const MAX_NETLIST_BYTES = 2 * 1024 * 1024;

function wrapMalformed(what, fn) {
  try { return fn(); } catch (e) {
    if (e instanceof MalformedDataError) throw new RpcError(`malformed ${what} return data: ${e.message}`, 'malformed');
    throw e;
  }
}

export function createTapeOutAdapter(rpc, network) {
  const factory = network.factory;
  const call = (to, data, block) => rpc.request('eth_call', [{ to, data }, block]);

  return {
    rpc,
    network,
    async chainId() {
      const r = await rpc.request('eth_chainId');
      if (typeof r !== 'string' || !/^0x[0-9a-f]+$/i.test(r)) throw new RpcError('malformed eth_chainId', 'malformed');
      return Number(BigInt(r));
    },
    async blockNumber() {
      const r = await rpc.request('eth_blockNumber');
      if (typeof r !== 'string' || !/^0x[0-9a-f]+$/i.test(r)) throw new RpcError('malformed eth_blockNumber', 'malformed');
      return Number(BigInt(r));
    },
    async block(tag) {
      const r = await rpc.request('eth_getBlockByNumber', [typeof tag === 'number' ? toQuantity(tag) : tag, false]);
      if (!r || typeof r !== 'object' || !/^0x[0-9a-f]+$/i.test(r.number ?? '') || !/^0x[0-9a-f]+$/i.test(r.timestamp ?? '')) throw new RpcError('malformed block', 'malformed');
      return { number: Number(BigInt(r.number)), timestamp: Number(BigInt(r.timestamp)), hash: typeof r.hash === 'string' ? r.hash : null };
    },
    async isCPU(processor, block) {
      const r = await call(factory, FUNCTIONS.isCPU.sel + encAddress(normalizeAddress(processor)), block);
      return wrapMalformed('isCPU', () => decodeBool(r));
    },
    async cpuCount(block) { const r = await call(factory, FUNCTIONS.cpuCount.sel, block); return wrapMalformed('cpuCount', () => Number(decodeUint(r, { maxBits: 53 }))); },
    async factoryIsSealed(block) { const r = await call(factory, FUNCTIONS.isSealed.sel, block); return wrapMalformed('isSealed', () => decodeBool(r)); },
    async factoryOwner(block) { const r = await call(factory, FUNCTIONS.owner.sel, block); return wrapMalformed('owner', () => decodeAddress(r)); },
    async implementationSlot(address, block) {
      const r = await rpc.request('eth_getStorageAt', [address, ERC1967_IMPLEMENTATION_SLOT, block]);
      return wrapMalformed('storage slot', () => decodeAddress(typeof r === 'string' && r.length === 66 ? r : 'x'));
    },
    async beaconOwner(block) { const r = await call(network.circuitBeacon, FUNCTIONS.owner.sel, block); return wrapMalformed('beacon owner', () => decodeAddress(r)); },
    async beaconImplementation(block) { const r = await call(network.circuitBeacon, FUNCTIONS.beaconImplementation.sel, block); return wrapMalformed('implementation', () => decodeAddress(r)); },
    async codeHash(address, block) {
      const code = await rpc.request('eth_getCode', [address, block]);
      if (typeof code !== 'string' || !/^0x([0-9a-f]{2})*$/i.test(code)) throw new RpcError('malformed eth_getCode', 'malformed');
      if (code === '0x') return null;
      return keccak256(hexToBytes(code, { maxBytes: 64 * 1024 }));
    },
    async processorName(processor, block) { const r = await call(processor, FUNCTIONS.name.sel, block); return wrapMalformed('name', () => decodeString(r, { maxLen: 256 })); },
    async ownerOf(processor, id, block) { const r = await call(processor, FUNCTIONS.ownerOf.sel + encUint(id), block); return wrapMalformed('ownerOf', () => decodeAddress(r)); },
    async circuitInfo(processor, id, block) {
      const r = await call(processor, FUNCTIONS.circuitInfo.sel + encUint(id), block);
      const [nIn, nOut, nState, gateCount] = wrapMalformed('circuitInfo', () => decodeWords(r, 4, 32)).map(Number);
      return { nIn, nOut, nState, gateCount };
    },
    async netlist(processor, id, block) {
      const r = await call(processor, FUNCTIONS.netlist.sel + encUint(id), block);
      return wrapMalformed('netlist', () => decodeBytes(r, { maxLen: MAX_NETLIST_BYTES }));
    },
    /** Encode eval(id, inputs) calldata. */
    evalCalldata(id, inputBytes) { return encodeCall(FUNCTIONS.eval.sel, [id], [inputBytes]); },
    /**
     * Batched eval for several packed inputs at one block. Returns per-input
     * { ok:true, bytes } or { ok:false, error } (revert / rpc error for that entry).
     */
    async evalMany(processor, id, inputsBytes, block) {
      const calls = inputsBytes.map((b) => ['eth_call', [{ to: processor, data: this.evalCalldata(id, b) }, block]]);
      const res = await rpc.batch(calls);
      return res.map((r) => {
        if (!r.ok) return r;
        try { return { ok: true, bytes: decodeBytes(r.result, { maxLen: 8192 }) }; }
        catch (e) { return { ok: false, error: new RpcError(`malformed eval return data: ${e.message}`, 'malformed') }; }
      });
    },
  };
}
