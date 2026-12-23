// A quote for one direct eval(id,bytes) call. No user-specified URL or calldata.
// Keep the verifier RPC allowlist unchanged. This isolated client adds only
// the estimate and price reads and never retries or switches endpoints.
import { NETWORKS } from './networks.js';
import { createTapeOutAdapter } from './adapter.js';
import { bitsToInt, intToBits, pack, unpackOutputStrict } from './tap02.js';
import { decodeBytes } from './abi.js';
import { compileSpec, normalizeSpec, specHash } from './spec.js';
import { reportHash, REPORT_FORMAT } from './report.js';
import { normalizeAddress, parseUint, toQuantity } from './hex.js';
import { STATUS } from './verify.js';

const network = NETWORKS.bsc;
const providers = [network.defaultRpc, 'https://bsc-rpc.publicnode.com'];

function quantity(value, label) {
  if (
    typeof value !== 'string' ||
    !/^0x(?:0|[1-9a-fA-F][a-fA-F0-9]{0,63})$/.test(value)
  )
    throw Error('Invalid ' + label + ' quantity');
  return BigInt(value);
}

function quoteClient(url, signal) {
  let id = 0;
  return async (method, params = []) => {
    if (
      ![
        'eth_chainId',
        'eth_getBlockByNumber',
        'eth_call',
        'eth_estimateGas',
        'eth_gasPrice',
      ].includes(method)
    )
      throw Error('Unsupported estimate method');
    if (id)
      await new Promise((resolve) =>
        setTimeout(resolve, network.rpcLimits.minGapMs),
      );
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(12000);
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      signal: stop,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw Error('Estimate unavailable (HTTP ' + res.status + ')');
    const reply = await res.json();
    stop.throwIfAborted();
    if (reply?.id !== id || reply.jsonrpc !== '2.0')
      throw Error('Invalid RPC envelope');
    if ('error' in reply || reply.result == null)
      throw Error(
        method +
          ' unavailable. The node may limit requests or lack pinned state.',
      );
    return reply.result;
  };
}

function bnb(wei) {
  const digits = String(wei).padStart(19, '0');
  return (digits.slice(0, -18) + '.' + digits.slice(-18))
    .replace(/0+$/, '')
    .replace(/\.$/, '');
}

export async function estimateCircuitGas({ report, input, signal } = {}) {
  signal?.throwIfAborted();
  const r = structuredClone(report);
  const { chain, subject, circuit, method } = r ?? {};
  if (
    r?.format !== REPORT_FORMAT ||
    r.mode !== 'live' ||
    r.result?.status !== STATUS.VERIFIED ||
    chain?.key !== 'bsc' ||
    chain.expectedChainId !== 56 ||
    chain.reportedChainId !== 56 ||
    !providers.includes(chain.rpc) ||
    !Number.isInteger(circuit?.nIn) ||
    circuit.nIn < 0 ||
    circuit.nIn > 12 ||
    circuit.nState !== 0 ||
    method?.coverage?.method !== 'exhaustive-onchain-eval' ||
    method.coverage.total !== 2 ** circuit.nIn ||
    method.coverage.checked !== method.coverage.total ||
    method.differential?.status !== 'agree' ||
    method.differential.agreed !== method.coverage.total ||
    r.mismatchCount !== 0 ||
    (await reportHash(r)) !== r.reportSha256
  )
    throw Error(
      'A verified BSC report from the public Dataseed or PublicNode endpoint is required',
    );
  const { number, hash, tag, timestamp } = chain.block ?? {};
  if (
    !Number.isSafeInteger(number) ||
    number <= 0 ||
    tag !== toQuantity(number) ||
    typeof hash !== 'string' ||
    !/^0x[a-f0-9]{64}$/i.test(hash) ||
    /^0x0+$/.test(hash) ||
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0
  )
    throw Error('Invalid pinned block');
  const processor = normalizeAddress(subject.processor);
  const circuitId = parseUint(subject.circuitId, {
    name: 'circuit ID',
    min: 1,
  });
  if (!['number', 'string'].includes(typeof input))
    throw Error('Enter a decimal circuit input');
  const x = parseUint(input, {
    name: 'Circuit input',
    max: method.coverage.total - 1,
  });
  const { spec } = normalizeSpec(r.spec.document);
  if (
    spec.inputs.length !== circuit.nIn ||
    spec.outputs.length !== circuit.nOut ||
    (await specHash(spec)) !== r.spec.sha256
  )
    throw Error('Spec does not match the circuit');
  const data = createTapeOutAdapter(null, network).evalCalldata(
    circuitId,
    pack(intToBits(x, circuit.nIn)),
  );
  const call = { to: processor, data };
  const request = quoteClient(chain.rpc, signal);
  async function checkPin() {
    if (quantity(await request('eth_chainId'), 'chain ID') !== 56n)
      throw Error('Expected BSC chain 56');
    const block = await request('eth_getBlockByNumber', [tag, false]);
    if (
      quantity(block.number, 'block') !== BigInt(number) ||
      block.hash !== hash ||
      quantity(block.timestamp, 'timestamp') !== BigInt(timestamp)
    )
      throw Error('Block differs from verification');
    return quantity(block.gasLimit, 'gas limit');
  }
  const limit = await checkPin();
  const output = decodeBytes(await request('eth_call', [call, tag]), {
    maxLen: 8192,
  });
  const result = unpackOutputStrict(output, circuit.nOut);
  const expected = compileSpec(spec)(x) & ((1n << BigInt(circuit.nOut)) - 1n);
  if (!result.ok || bitsToInt(result.bits) !== expected)
    throw Error('Circuit output mismatch at verified block');
  const gas = quantity(await request('eth_estimateGas', [call, tag]), 'gas');
  if (gas < 21000n || gas > limit) throw Error('Inconsistent gas quote');
  const price = quantity(await request('eth_gasPrice'), 'gas price');
  const quotedAt = new Date().toISOString();
  if (!price || (await checkPin()) !== limit)
    throw Error('Inconsistent gas quote');
  const fee = gas * price;
  return {
    chainId: 56,
    blockNumber: number,
    blockHash: hash,
    processor,
    circuitId,
    input: x,
    output: String(expected),
    rpc: chain.rpc,
    quotedAt,
    gasUnits: String(gas),
    gasPriceWei: String(price),
    estimatedFeeWei: String(fee),
    estimatedFeeBnb: bnb(fee),
    notice:
      'Estimate for one direct eval call at the verified block using a current gas price and the node’s default caller. Read-only checks paid no on-chain fee. No transaction was sent.',
  };
}
