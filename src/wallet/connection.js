// Existing-wallet connection (src/wallet/). TapeMind never creates, imports or holds a wallet:
// the user's wallet extension keeps custody and does every signature.
//
// Least privilege:
// - Connecting sends exactly one permission request, eth_requestAccounts (EIP-1102 / EIP-1193),
//   and then reads eth_chainId. Nothing is requested when the page loads.
// - All other calls go through a guarded reader that allows read-only methods only. Signing,
//   permission, chain-switching, chain-adding, asset-watching and raw-transaction methods are refused.
// - TapeMind never switches the wallet's network. On a wrong network it explains the mismatch and
//   the user switches in the wallet, if they want to.
// - Any account or chain change, a wallet "disconnect" event, or an explicit disconnect clears the
//   connection's generation: anything prepared under the old state is stale and is refused later.
// - "Disconnect" here forgets the account in TapeMind and stops listening. EIP-1193 gives sites no
//   standard way to revoke the wallet's site permission; the user removes it in the wallet itself.
// No timers, no storage, no logging.

import { parseAddress, parseChainId } from './address.js';

/** Methods used to connect. eth_requestAccounts is the only permission request TapeMind ever makes. */
export const CONNECT_METHODS = Object.freeze(['eth_requestAccounts', 'eth_chainId']);
/** Read-only methods the preflight may use through the connected wallet. */
export const READ_METHODS = Object.freeze(['eth_chainId', 'eth_blockNumber', 'eth_getBlockByNumber', 'eth_getCode', 'eth_call', 'eth_estimateGas', 'eth_gasPrice']);

export class WalletError extends Error {
  constructor(message, code, extra = {}) { super(message); this.name = 'WalletError'; this.code = code; Object.assign(this, extra); }
}

const RAW = new WeakMap(); // connection -> raw provider; read only by transfer.js (enforced by test/wallet/separation.test.js)

function providerCode(e) {
  const c = e?.code;
  if (c === 4001) return 'REJECTED_BY_USER';
  if (c === 4100) return 'UNAUTHORIZED';
  if (c === 4200) return 'UNSUPPORTED_METHOD';
  if (c === 4900 || c === 4901) return 'WALLET_DISCONNECTED';
  if (c === -32002) return 'REQUEST_ALREADY_PENDING';
  return 'WALLET_ERROR';
}

/**
 * Create a connection controller for one wallet the user chose.
 * @param {object} wallet  an entry from buildWalletList() (id, label, provider)
 * @param {object} [opts]  { expectedChainId: number|null } from the BEM config (null when not configured)
 */
export function createWalletConnection(wallet, { expectedChainId = null } = {}) {
  if (!wallet || typeof wallet.provider?.request !== 'function') throw new WalletError('No wallet selected.', 'NO_WALLET');
  const provider = wallet.provider;
  const subscribers = new Set();
  let state = { status: 'DISCONNECTED', account: null, chainId: null, generation: 0, reason: null };
  let listening = false;

  const set = (patch, event) => {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of subscribers) { try { fn(snapshot(), event); } catch { /* a subscriber error never changes wallet state */ } }
  };
  const bump = () => state.generation + 1;

  function snapshot() {
    return Object.freeze({
      walletId: wallet.id, walletLabel: wallet.label, recognised: wallet.recognised ?? null,
      status: state.status, account: state.account, chainId: state.chainId,
      generation: state.generation, reason: state.reason, network: network(),
    });
  }

  function network() {
    if (state.chainId === null) return Object.freeze({ status: 'UNKNOWN' });
    if (expectedChainId === null) return Object.freeze({ status: 'NO_CONFIGURED_CHAIN', chainId: state.chainId });
    if (state.chainId === expectedChainId) return Object.freeze({ status: 'MATCH', chainId: state.chainId, expectedChainId });
    return Object.freeze({ status: 'MISMATCH', chainId: state.chainId, expectedChainId });
  }

  const onAccounts = (accounts) => {
    if (state.status !== 'CONNECTED') return;
    if (!Array.isArray(accounts) || accounts.length === 0) return drop('WALLET_LOCKED_OR_ACCESS_REMOVED');
    const a = parseAddress(accounts[0]);
    if (!a.ok) return drop('WALLET_REPORTED_MALFORMED_ACCOUNT');
    if (a.address === state.account) return;
    set({ account: a.address, generation: bump(), reason: 'ACCOUNT_CHANGED' }, 'accountsChanged');
  };
  const onChain = (chainId) => {
    if (state.status !== 'CONNECTED') return;
    const id = parseChainId(chainId);
    if (id === null) return drop('WALLET_REPORTED_MALFORMED_CHAIN');
    if (id === state.chainId) return;
    set({ chainId: id, generation: bump(), reason: 'NETWORK_CHANGED' }, 'chainChanged');
  };
  const onDisconnect = () => { if (state.status === 'CONNECTED') drop('WALLET_DISCONNECTED'); };

  function listen() {
    if (listening || typeof provider.on !== 'function') return;
    provider.on('accountsChanged', onAccounts);
    provider.on('chainChanged', onChain);
    provider.on('disconnect', onDisconnect);
    listening = true;
  }
  function unlisten() {
    if (!listening) return;
    const off = typeof provider.removeListener === 'function' ? provider.removeListener.bind(provider) : (typeof provider.off === 'function' ? provider.off.bind(provider) : null);
    if (off) { off('accountsChanged', onAccounts); off('chainChanged', onChain); off('disconnect', onDisconnect); }
    listening = false;
  }
  function drop(reason) {
    unlisten();
    RAW.delete(api);
    set({ status: 'DISCONNECTED', account: null, chainId: null, generation: bump(), reason }, 'disconnected');
  }

  async function connect() {
    if (state.status === 'CONNECTING') throw new WalletError('A connection request is already open in the wallet.', 'REQUEST_ALREADY_PENDING');
    if (state.status === 'CONNECTED') return snapshot();
    const myGen = bump();
    set({ status: 'CONNECTING', account: null, chainId: null, generation: myGen, reason: null }, 'connecting');
    try {
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      if (state.generation !== myGen) throw new WalletError('Connection was cancelled.', 'CANCELLED');
      if (!Array.isArray(accounts) || accounts.length === 0) throw new WalletError('The wallet approved no account.', 'NO_ACCOUNT');
      const a = parseAddress(accounts[0]);
      if (!a.ok) throw new WalletError(`The wallet returned a malformed account (${a.code}).`, 'MALFORMED_ACCOUNT');
      const chainId = parseChainId(await provider.request({ method: 'eth_chainId' }));
      if (state.generation !== myGen) throw new WalletError('Connection was cancelled.', 'CANCELLED');
      if (chainId === null) throw new WalletError('The wallet returned a malformed chain ID.', 'MALFORMED_CHAIN');
      listen();
      set({ status: 'CONNECTED', account: a.address, chainId, generation: bump(), reason: null }, 'connected');
      RAW.set(api, provider);
      return snapshot();
    } catch (e) {
      if (state.generation === myGen || state.status === 'CONNECTING') {
        unlisten();
        const code = e instanceof WalletError ? e.code : providerCode(e);
        set({ status: 'DISCONNECTED', account: null, chainId: null, generation: bump(), reason: code }, 'failed');
        throw e instanceof WalletError ? e : new WalletError(code === 'REJECTED_BY_USER' ? 'You declined the connection in the wallet.' : `The wallet could not connect (${code}).`, code);
      }
      throw e;
    }
  }

  /** Explicit, local disconnect. Clears account, chain and every prepared item (generation bump). */
  function disconnect() {
    unlisten();
    RAW.delete(api);
    set({ status: 'DISCONNECTED', account: null, chainId: null, generation: bump(), reason: 'DISCONNECTED_BY_USER' }, 'disconnected');
    return snapshot();
  }

  /** Read-only call through the connected wallet. Refuses every method outside READ_METHODS. */
  async function read(method, params = []) {
    if (!READ_METHODS.includes(method)) throw new WalletError(`Method ${method} is not allowed: the wallet reader is read-only.`, 'METHOD_REFUSED');
    if (state.status !== 'CONNECTED') throw new WalletError('Wallet is not connected.', 'NOT_CONNECTED');
    try { return await provider.request({ method, params }); }
    catch (e) { throw new WalletError(`Wallet read ${method} failed (${providerCode(e)}).`, 'READ_FAILED', { providerCode: e?.code }); }
  }

  const api = Object.freeze({
    connect, disconnect, read, snapshot,
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
  });
  return api;
}

/** Internal: the raw provider of a connected wallet. Used only by transfer.js for the one confirmed send. */
export function rawProviderOf(connection) { return RAW.get(connection) ?? null; }
