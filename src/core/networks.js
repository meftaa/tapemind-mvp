// Network configuration. Every value carries its source. Addresses are pinned in the client,
// never fetched from a server (same rule TAP-10 §5.1 sets for its clients).
// The chain ID in this table is checked against eth_chainId before any other read.

export const SOURCES = Object.freeze({
  TAP02: 'https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md',
  TAP10: 'https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md',
  TAPKIT: 'https://github.com/TapeOutProtocol/TapeKit/blob/main/SPEC.md',
  BSC_RPC_DOCS: 'https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/',
  XLAYER_RPC_DOCS: 'https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints',
});

export const NETWORKS = Object.freeze({
  bsc: {
    key: 'bsc',
    name: 'BNB Smart Chain',
    chainId: 56,
    live: true,
    defaultRpc: 'https://bsc-dataseed.bnbchain.org',
    rpcSource: `${SOURCES.BSC_RPC_DOCS} (official BNB Chain docs; documented limit 10K requests / 5 min)`,
    factory: '0x68224f668083c29e9800be2a646d42d18cedf7e2',
    factoryImplementation: '0xa68ccf4931d98ad0a4be15ee40542edc0dec6422',
    circuitBeacon: '0xf8d6d8eb894d6971c8976ad8b4971cbefe028156',
    circuitImplementation: '0x8e1d125def6d3826c278299273a0760d47626068',
    processorCodeHash: '0xd8c4b0216e0aadd615fbd134465b6af060a11769edc7c844d8f14d1b8a783992',
    addressSource: `${SOURCES.TAP02} (Deployments) and ${SOURCES.TAP10} (Deployments)`,
    evidence: 'TAP-02 states its encoding, evaluation semantics and read-only functions were confirmed read-only against this chain on 2026-09-29.',
    staleAfterSeconds: 120,
    rpcLimits: { minGapMs: 150, batchSize: 8, maxCalls: 4500 },
  },
  xlayer: {
    key: 'xlayer',
    name: 'X Layer',
    chainId: 196,
    live: true,
    defaultRpc: 'https://rpc.xlayer.tech',
    rpcSource: `${SOURCES.XLAYER_RPC_DOCS} (official X Layer docs; documented limit 100 requests / s / IP)`,
    factory: '0x1f09daefa827f02cbb40967cc91b259763760761',
    factoryImplementation: '0x74956236ab64ed143933040b4137e8a352e4d17b',
    circuitBeacon: '0xf70d1ed4f62cf3780157b0b421b7e2f45bd0991c',
    circuitImplementation: '0x977f217887e085d298cb3819cdad5a0ee35f29b2',
    processorCodeHash: '0x57aa306fd0be97087da3534e03398f5ff4efd533b5be4e45a405ce86fa6717d5',
    addressSource: `${SOURCES.TAP10} (Deployments, "Base (8453) and X Layer (196)" column)`,
    evidence: 'TAP-10 lists these contracts. TAP-02 says it has not compared X Layer contracts with its text; its verified-source statements apply to BNB Smart Chain only. Community projects report that the X Layer factory implementation differs from the TAP-10 value (project-authored, not checked here).',
    staleAfterSeconds: 120,
    rpcLimits: { minGapMs: 150, batchSize: 8, maxCalls: 4500 },
  },
  mock: {
    key: 'mock',
    name: 'MOCK (no chain, local fixtures)',
    chainId: 31337,
    live: false,
    defaultRpc: 'mock://tapemind-fixtures',
    rpcSource: 'In-memory fake JSON-RPC node (src/core/mocknode.js). Nothing is read from any blockchain.',
    factory: '0x000000000000000000000000000000000000f0f0',
    factoryImplementation: '0x000000000000000000000000000000000000f1f1',
    circuitBeacon: '0x000000000000000000000000000000000000b0b0',
    circuitImplementation: '0x000000000000000000000000000000000000c1c1',
    processorCodeHash: '0x13950a48845a421e138936465fd68c9b4f3d6be066a03ee4259f6f9cb9fe6182', // keccak256 of the mock node's fake code
    addressSource: 'fake addresses, mock only',
    evidence: 'Mock data. Circuits are TAP-02 vectors and constructed examples.',
    staleAfterSeconds: 120,
    rpcLimits: { minGapMs: 0, batchSize: 16, maxCalls: 5000 },
  },
});

export function getNetwork(key) {
  const n = NETWORKS[key];
  if (!n) throw new Error(`unknown network '${key}'. Known: ${Object.keys(NETWORKS).join(', ')}`);
  return n;
}

/** Example live targets, taken from primary-source evidence. Their expected function is a hint, not a verified fact. */
export const LIVE_EXAMPLES = Object.freeze([
  {
    network: 'bsc', processor: '0xb1024b89886b9a34aa4ff5f31c411d708b20a14c', circuitId: 3151, spec: 'POPCOUNT8',
    note: 'TAP-02 Test Cases: on-chain bytes of circuit #3151 (8 in, 4 out, 55 NAND) whose outputs are the popcount of the inputs.',
  },
  {
    network: 'bsc', processor: '0x50a994e71615474b55559ff4f500928fbc339dd9', circuitId: 4707, spec: 'NAND2',
    note: 'TAP-02 chain-verification table lists this circuit as 2 in, 1 out, 1 NAND gate. That it computes NAND(in0, in1) is a guess for you to check: a single NAND could also use a constant or one input twice.',
  },
  {
    network: 'xlayer', processor: '0x839bdd6fa7a66416a609a735e11de5411b98574e', circuitId: 1, spec: 'XOR2',
    note: 'Community-reported (TruthTable README): X Layer processor 0, circuit #1 behaves as XOR2. Project-authored claim.',
  },
]);
