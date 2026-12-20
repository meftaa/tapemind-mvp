// Offline mocks for the wallet tests. No real wallet, RPC, chain, key, signature or transaction.
// Every address below is made up for tests. The mock chain uses chain ID 97 (BSC Testnet, the only
// accepted test network) but every provider and reader here is an in-memory mock: nothing reaches a chain.
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { keccak256, selectorOf } from '../../src/core/keccak.js';
import { canonicalJson, utf8, bytesToHex, hexToBytes } from '../../src/core/hex.js';
import { configDigest, CONFIG_FORMAT } from '../../src/wallet/config.js';

export const MOCK_CHAIN = 97;
export const ACCOUNT = '0x1111111111111111111111111111111111111111';
export const ACCOUNT_2 = '0x2222222222222222222222222222222222222222';
export const TOKEN = '0x00000000000000000000000000000000000be111';
export const REGISTRY = '0x00000000000000000000000000000000000be222';
export const GOOD = '0x3333333333333333333333333333333333333333';
export const OTHER = '0x4444444444444444444444444444444444444444';
export const REGISTRY_CODE = '0x6080604052348015600f57600080fd5b50';
export const REGISTRY_CODE_HASH = keccak256(hexToBytes(REGISTRY_CODE));
export const SIGNATURE = 'isApprovedRecipient(address)'; // a made-up function for the mock registry
export const SELECTOR = selectorOf(SIGNATURE);
export const NOW = Date.parse('2026-12-19T12:00:00Z'); // fixed test clock
export const TX_HASH = '0x' + 'ab'.repeat(32);
// A made-up local test network for the mock configs. The URL uses the reserved .invalid domain.
export const MOCK_NETWORK = Object.freeze({ name: 'BSC Testnet', isTestnet: true, officialSource: 'https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/' });

/** A scriptable EIP-1193 provider that records every request. */
export function mockProvider(opts = {}) {
  const calls = [];
  const listeners = new Map();
  const st = {
    accounts: [ACCOUNT], chainId: MOCK_CHAIN, blockNumber: 1000, blockHash: '0x' + 'cd'.repeat(32), blockTime: Math.floor(NOW / 1000) - 5,
    code: REGISTRY_CODE, listed: new Set([GOOD]), gas: 52000n, gasPrice: 1_000_000_000n, sendResult: TX_HASH, ...opts,
  };
  const provider = {
    st, calls,
    async request({ method, params } = {}) {
      calls.push({ method, params });
      if (st.fail?.[method]) throw st.fail[method];
      switch (method) {
        case 'eth_requestAccounts': return st.accounts;
        case 'eth_chainId': return '0x' + st.chainId.toString(16);
        case 'eth_getBlockByNumber': return { number: '0x' + st.blockNumber.toString(16), hash: st.blockHash, timestamp: '0x' + st.blockTime.toString(16) };
        case 'eth_getCode': return st.code;
        case 'eth_call': {
          const [{ to, data }] = params;
          if (st.word) return st.word;
          if (to !== REGISTRY || data.slice(0, 10) !== SELECTOR || data.length !== 74) return '0x' + '0'.repeat(64);
          const who = '0x' + data.slice(-40);
          return '0x' + (st.listed.has(who) ? '1' : '0').padStart(64, '0');
        }
        case 'eth_estimateGas': return '0x' + st.gas.toString(16);
        case 'eth_gasPrice': return '0x' + st.gasPrice.toString(16);
        case 'eth_sendTransaction': return st.sendResult;
        default: { const e = new Error(`mock: method ${method} not supported`); e.code = 4200; throw e; }
      }
    },
    on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, new Set()); listeners.get(ev).add(fn); },
    removeListener(ev, fn) { listeners.get(ev)?.delete(fn); },
    emit(ev, arg) { for (const fn of [...(listeners.get(ev) ?? [])]) fn(arg); },
    listenerCount(ev) { return listeners.get(ev)?.size ?? 0; },
    methods() { return calls.map((c) => c.method); },
  };
  return provider;
}

/** A standalone read-only reader over its own mock chain state (an "independent RPC"). */
export function mockReader(opts = {}) {
  const p = mockProvider(opts);
  const read = (method, params) => p.request({ method, params });
  read.provider = p;
  return read;
}

export const walletEntry = (provider, id = 'eip6963:test') => ({ id, label: 'Test wallet', recognised: null, provider });

export function withReview(cfg) {
  const c = { ...cfg, ownerReview: null };
  return { ...c, ownerReview: { reviewer: 'test owner', reviewedOn: '2026-12-19', configDigest: configDigest(c) } };
}

export function registryConfig(over = {}) {
  return withReview({
    format: CONFIG_FORMAT, mode: 'testnet', network: MOCK_NETWORK,
    token: { kind: 'owner-test-token-not-bem', symbol: 'TMTEST', chainId: MOCK_CHAIN, contract: TOKEN, decimals: 18, nativeSymbol: 'MOCK', source: 'test fixture (mock chain only)' },
    verification: {
      kind: 'onchain-registry', chainId: MOCK_CHAIN, registry: REGISTRY, registryCodeHash: REGISTRY_CODE_HASH,
      functionSignature: SIGNATURE, selector: SELECTOR, returns: 'bool', maxBlockAgeSeconds: 120,
      rpcUrls: [], useWalletReader: true, minAgreeingReaders: 1, source: 'mock registry (tests only)',
      ...over.verification,
    },
    transfers: { enabled: true },
    ...(over.top ?? {}),
  });
}

/** Fixed Ed25519 key pair for mock signed allowlists (tests only; never shipped). Same keys every run. */
let keyCounter = 0;
export function testKey(seedByte = ++keyCounter) {
  const seed = Buffer.alloc(32, seedByte);
  const privateKey = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
  const publicKey = createPublicKey(privateKey);
  const raw = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url');
  return { publicKeyHex: bytesToHex(raw), sign: (bytes) => bytesToHex(sign(null, Buffer.from(bytes), privateKey)) };
}

export function allowlistConfig(key, over = {}) {
  return withReview({
    format: CONFIG_FORMAT, mode: 'testnet', network: MOCK_NETWORK,
    token: { kind: 'owner-test-token-not-bem', symbol: 'TMTEST', chainId: MOCK_CHAIN, contract: TOKEN, decimals: 18, nativeSymbol: null, source: 'test fixture (mock chain only)' },
    verification: {
      kind: 'signed-allowlist', chainId: MOCK_CHAIN, issuer: 'test-owner-key-1', publicKeyHex: key.publicKeyHex, tokenContract: TOKEN,
      documentUrls: ['https://allowlist.invalid/a.json'], maxDocumentAgeSeconds: 86400, minSequence: 3, source: 'mock signed allowlist (tests only)',
      ...over.verification,
    },
    transfers: { enabled: true },
  });
}

export function signedDoc(key, over = {}, { tamper } = {}) {
  const payload = {
    chainId: MOCK_CHAIN, tokenContract: TOKEN, issuer: 'test-owner-key-1', sequence: 5,
    issuedAt: '2026-12-19T06:00:00Z', expiresAt: '2026-12-26T06:00:00Z', recipients: [GOOD], ...over,
  };
  const value = key.sign(utf8(canonicalJson(payload)));
  const doc = { format: 'tapemind-bem-recipient-allowlist/1', payload: tamper ? { ...payload, ...tamper } : payload, signature: { alg: 'Ed25519', keyId: 'test-owner-key-1', value } };
  return JSON.stringify(doc);
}

/** A fetch that must never be reached in wallet tests. */
export function forbidNetwork() {
  const real = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('network is forbidden in wallet tests'); };
  return () => { globalThis.fetch = real; };
}
