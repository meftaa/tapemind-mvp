// Account login only. No automatic wallet selection or requests during discovery.
import {bytesToHex, utf8} from '../core/hex.js';

export const ACCOUNT_REQUEST='eth_requestAccounts';
export const SIGN_REQUEST='personal_sign';
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

export function discoverWallets(onChange) {
  const announced = new Map();
  const conflicts = new Set();
  const emit = () => {
    const choices = new Map();
    function add(provider, name) {
      if (typeof provider?.request !== 'function' || conflicts.has(provider) || choices.has(provider)) return;
      choices.set(provider, {name, provider});
    }
    for (const {provider, name} of announced.values()) add(provider, name);
    // Legacy browsers may inject a list of providers or just one connector.
    const legacy = window.ethereum;
    const providers = Array.isArray(legacy?.providers) ? legacy.providers : [];
    for (const provider of providers) add(provider, 'Browser wallet');
    if (!providers.length) add(legacy, 'Browser wallet');
    add(window.bitkeep?.ethereum, 'Bitget Wallet');
    add(window.okxwallet, 'OKX Wallet');
    add(window.trustwallet, 'Trust Wallet');
    add(window.BinanceChain, 'Binance Wallet');
    onChange([...choices.values()]);
  };
  const announce = ({detail}) => {
    const {info, provider} = detail || {};
    if (typeof provider?.request !== 'function' || typeof info?.uuid !== 'string' ||
        !uuid.test(info.uuid) || typeof info.name !== 'string') return;
    // Labels are self-reported. Never render wallet-supplied markup or icons.
    const name = info.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 64);
    if (!name) return;
    const key = info.uuid.toLowerCase();
    const previous = announced.get(key);
    if (previous) {
      if (provider === previous.provider) return;
      conflicts.add(provider);
      conflicts.add(previous.provider);
    } else {
      announced.set(key, {provider, name});
    }
    emit();
  };
  window.addEventListener('eip6963:announceProvider', announce);
  window.addEventListener('ethereum#initialized', emit);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  emit();
  return () => {
    window.removeEventListener('eip6963:announceProvider', announce);
    window.removeEventListener('ethereum#initialized', emit);
  };
}

async function post(path, data, id) {
  const response = await fetch('/api/auth/' + path, {
    method: 'POST', mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
    headers: {'Content-Type': 'application/json',...(id?{'X-TapeMind-User':id}:{})}, body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Object.assign(Error('wallet-auth'),{status:response.status});
  return response.json();
}

// Reconstruct the complete allowed SIWE text before opening the signature prompt.
// A malicious or misconfigured endpoint cannot supply extra statements or resources.
function checkChallenge(message, address, chainId, linkId) {
  if (typeof message !== 'string' || message.length > 1024) throw Error('challenge');
  const lines = message.split('\n');
  const account = lines[1];
  const nonce = lines[8]?.match(/^Nonce: ([a-f0-9]{32})$/)?.[1];
  const issued = Date.parse(lines[9]?.slice('Issued At: '.length));
  const expires = issued + 300000;
  if (!nonce || account?.toLowerCase() !== address.toLowerCase() ||
      !Number.isFinite(issued) || issued > Date.now() + 60000 || expires <= Date.now()) throw Error('challenge');
  const expected = [
    location.host + ' wants you to sign in with your Ethereum account:',
    account, '', linkId?'Link this wallet to my TapeMind account. No transactions or payments.':'Sign in to TapeMind. No transactions or payments.', '',
    'URI: ' + location.origin, 'Version: 1', 'Chain ID: ' + chainId, 'Nonce: ' + nonce,
    'Issued At: ' + new Date(issued).toISOString(), 'Expiration Time: ' + new Date(expires).toISOString()
  ].join('\n');
  if (message !== expected) throw Error('challenge');
}

// Called only after the user explicitly selects a provider.
export async function signInWallet(provider,linkId,signal) {
  if (!globalThis.isSecureContext) throw Error('insecure');
  const accounts = await provider.request({ method: ACCOUNT_REQUEST });
  const address = Array.isArray(accounts) && accounts[0];
  if (typeof address !== 'string' || !/^0x[\da-f]{40}$/i.test(address)) throw Error('account');
  const chain = await provider.request({ method: 'eth_chainId' });
  const chainId = Number(chain);
  if (typeof chain !== 'string' || !/^0x[\da-f]+$/i.test(chain) ||
      !Number.isSafeInteger(chainId) || chainId < 1) throw Error('chain');
  signal?.throwIfAborted();
  const {message} = await post('challenge', {address, chainId,...(linkId?{link:true}:{})},linkId);
  signal?.throwIfAborted();
  checkChallenge(message, address, chainId, linkId);
  const hex = bytesToHex(utf8(message));
  const signature = await provider.request({ method: SIGN_REQUEST, params: [hex, address] });
  if (typeof signature !== 'string' || !/^0x[\da-f]{130}$/i.test(signature)) throw Error('signature');
  checkChallenge(message, address, chainId, linkId);
  signal?.throwIfAborted();
  const {user} = await post('verify', {message, signature});
  if ((linkId?user?.id!==linkId:user?.provider !== 'wallet') || user.address?.toLowerCase() !== address.toLowerCase()) throw Error('wallet-auth');
  return user;
}
