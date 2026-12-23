// Public RPC and published documents only. No input changes trust anchors.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { createSession } from '../src/core/session.js';
import { NETWORKS } from '../src/core/networks.js';
import { toQuantity } from '../src/core/hex.js';
import { keccak256 } from '../src/core/keccak.js';

const n = NETWORKS.bsc;
const endpoints = [n.defaultRpc, 'https://bsc-rpc.publicnode.com'];
const clients = endpoints.map((rpcUrl) =>
  createSession({ network: 'bsc', rpcUrl, signal: AbortSignal.timeout(45000) }),
);
const heads = await Promise.all(
  clients.map(async ({ adapter: a }) => {
    assert.equal(await a.chainId(), 56);
    return a.blockNumber();
  }),
);
const number = Math.min(...heads) - 10;
assert.ok(Number.isSafeInteger(number) && number > 0);
const tag = toQuantity(number);
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function sample({ adapter: a, rpc }) {
  const block = await a.block(number);
  assert.equal(block.number, number);
  assert.match(block.hash, /^0x[0-9a-f]{64}$/i);
  assert.ok(Math.abs(Date.now() / 1000 - block.timestamp) < 120);
  const implementation = await a.implementationSlot(n.factory, tag);
  const runtime = await rpc.request('eth_getCode', [implementation, tag]);
  assert.match(runtime, /^0x(?:[a-f0-9]{2})+$/i);
  const bytes = Buffer.from(runtime.slice(2), 'hex');
  const code = {
    bytes: bytes.length,
    sha256: sha256(bytes),
    keccak256: keccak256(bytes),
    metadataSuffix: bytes.subarray(-55).toString('hex'),
  };
  const owner = async (to) => {
    const response = await rpc.request('eth_call', [
      { to, data: '0x8da5cb5b' },
      tag,
    ]);
    assert.match(response, /^0x0{24}[a-f0-9]{40}$/i);
    return '0x' + response.slice(-40);
  };
  const sealWord = await rpc.request('eth_call', [
    { to: n.factory, data: '0x631f9852' },
    tag,
  ]);
  assert.match(sealWord, /^0x0{63}[01]$/);
  const result = {
    block,
    implementation,
    code,
    sealWord,
    owner: await owner(n.factory),
    beaconOwner: await owner(n.circuitBeacon),
    beaconImplementation: await a.beaconImplementation(tag),
  };
  assert.deepEqual(await a.block(number), block);
  return result;
}
const [x, y] = await Promise.all(clients.map(sample));
assert.deepEqual(x, y);
const requests = [
  [
    'TAP10',
    'https://raw.githubusercontent.com/TapeOutProtocol/TAPs/main/TAPs/TAP-10.md',
    /Factory implementation \(seal constant[^\n]*?(0x[a-f0-9]{40})/i,
  ],
  [
    'TapeKit',
    'https://raw.githubusercontent.com/TapeOutProtocol/TapeKit/main/kernel/src/config.js',
    /implementation:\s*'(0x[a-f0-9]{40})'/i,
  ],
  [
    'Sourcify',
    'https://sourcify.dev/server/v2/contract/56/' +
      x.implementation +
      '?fields=all',
  ],
  ['BscScan', 'https://bscscan.com/address/' + x.implementation],
];
const sources = await Promise.all(
  requests.map(async ([name, url, pattern]) => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(14000) });
      const data = await r.text();
      const item = { name, url, status: r.status };
      if (r.ok && pattern)
        Object.assign(item, {
          sha256: sha256(data),
          factory: data.match(pattern)?.[1]?.toLowerCase() ?? null,
        });
      if (name === 'Sourcify' && [200, 404].includes(r.status)) {
        const s = JSON.parse(data);
        item.runtimeMatch = s.runtimeMatch ?? null;
        item.creationMatch = s.creationMatch ?? null;
      }
      return item;
    } catch {
      return { name, url, status: 'unavailable' };
    }
  }),
);
const conditions = {
  implementationMatchesPin: x.implementation === n.factoryImplementation,
  implementationMatchesPublishedListing: sources[0].factory
    ? x.implementation === sources[0].factory
    : null,
  reportsSealed: BigInt(x.sealWord) === 1n,
  beaconOwnedByFactory: x.beaconOwner === n.factory,
  beaconImplementationMatchesPin:
    x.beaconImplementation === n.circuitImplementation,
};
console.log(
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      chainId: 56,
      endpoints,
      heads,
      observationsAgree: true,
      factory: n.factory,
      beacon: n.circuitBeacon,
      pin: n.factoryImplementation,
      beaconPin: n.circuitImplementation,
      observed: x,
      sources,
      conditions,
    },
    null,
    2,
  ),
);
