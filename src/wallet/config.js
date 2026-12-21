// BEM transfer configuration (src/wallet/). The OWNER supplies every canonical value here.
//
// TWO SEPARATE MODES.
//   production (this file, BEM_TRANSFER_CONFIG): transfers are disabled IN CODE by
//     PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false. No config value, review record, flag or
//     argument can turn them on. Enabling production would need a reviewed code change made only
//     after the owner's separate written approval. It is not prepared here.
//   testnet (src/wallet/testnet-config.js, BEM_TESTNET_CONFIG): the only mode that can ever allow a
//     user-confirmed transfer, and only on an owner-declared test network. It refuses known mainnet
//     chain IDs and any value shared with the production config, and its review digest covers the
//     mode, so a testnet review can never be reused for production.
//
// Nothing below is invented. TapeMind's project files contain no BEM token contract, chain ID,
// decimals, recipient registry, signed allowlist or verification rule, so every canonical value is
// null and transfers are disabled. With these values the feature is MOCK-ONLY: the code paths run
// in the offline tests against mock wallets and mock data, never against a real chain.
//
// To enable user-confirmed transfers the owner must, in this file:
//   1. fill token.chainId, token.contract, token.decimals and token.source;
//   2. fill `verification` with ONE source (see docs/WALLET.md for both shapes);
//   3. set transfers.enabled = true;
//   4. add ownerReview = { reviewer, reviewedOn, configDigest } where configDigest is
//      configDigest(config) of the exact values above (`npm run wallet:config` prints it).
// Any later edit changes the digest and turns transfers off again until it is reviewed.
// The digest is a local consistency marker that ties the review to these exact values. It is not
// a signature and does not authenticate who edited the file.

import { keccak256 } from '../core/keccak.js';
import { canonicalJson } from '../core/hex.js';
import { parseAddress } from './address.js';
import { selectorOf } from '../core/keccak.js';
import { NETWORKS, SOURCES } from '../core/networks.js';

export const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };

export const CONFIG_FORMAT = 'tapemind-bem-transfer-config/1';
export const CONFIG_MODES = Object.freeze(['production', 'testnet']);

/** Production (mainnet) transfers are off in code. Do not change without the owner's separate written approval. */
export const PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false;

/**
 * Chain IDs that testnet mode always refuses, with their sources. This is a backstop, not a list of
 * every mainnet: testnet mode also needs an owner-declared test network with an official source, and
 * the connected wallet must be on exactly that chain.
 */
export const REFUSED_MAINNET_CHAINS = deepFreeze([
  { chainId: 1, name: 'Ethereum mainnet', source: 'EIP-155 chain ID table (https://eips.ethereum.org/EIPS/eip-155)' },
  ...Object.values(NETWORKS).filter((n) => n.live).map((n) => ({ chainId: n.chainId, name: n.name, source: `src/core/networks.js (${n.key}; ${n.key === 'bsc' ? SOURCES.BSC_RPC_DOCS : SOURCES.XLAYER_RPC_DOCS})` })),
]);
export const isRefusedMainnet = (chainId) => REFUSED_MAINNET_CHAINS.some((c) => c.chainId === chainId);

/**
 * The ONLY test networks testnet mode accepts (an allow-list, on top of the refused-mainnet list).
 * Owner choice 2026-12-20: BSC Testnet. Values from BNB Chain's wallet-configuration docs, read on
 * 2026-12-20. Any other chain ID, test network or not, is refused in the config, in the recipient
 * check and at the connected wallet. Adding a network here is a reviewed code change.
 */
export const ACCEPTED_TEST_NETWORKS = deepFreeze([
  { chainId: 97, name: 'BSC Testnet', nativeSymbol: 'tBNB', explorer: 'https://testnet.bscscan.com/', source: 'https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/' },
]);
export const isAcceptedTestChain = (chainId) => ACCEPTED_TEST_NETWORKS.some((n) => n.chainId === chainId);

/**
 * The one token kind testnet mode accepts: an ERC-20 the OWNER deploys on a public test network for
 * testing only (contracts/TapeMindTestToken.sol is the reviewed source). It is NOT TapeOut's BEM and
 * has no value. TapeOut's team said on 2026-12-20 that there is no official public BEM testnet, so
 * testnet mode never treats any token as BEM. A real BEM testnet would need a separate reviewed code
 * change after the owner's written approval.
 */
export const TEST_TOKEN_KIND = 'owner-test-token-not-bem';

/**
 * BEM contract addresses that testnet mode always refuses as a test token, with their sources. They
 * are listed only so they can be refused; TapeMind never sends to or reads them.
 */
export const KNOWN_BEM_CONTRACTS = deepFreeze([
  { contract: '0x5ce033b2bfca3af30b3e8c8457deaf776a8b695a', chain: 'BNB Smart Chain (56)', source: 'TAP-11 (Draft) in TapeOutProtocol/TAPs; TapeOut team reply of 2026-12-20' },
  { contract: '0x60e62efa9405d6873c5deabd4e6cc91c25363952', chain: 'X Layer (196)', source: 'TapeOutProtocol/TapeTape; TapeOut team reply of 2026-12-20 (LayerZero lock-and-mint copy)' },
]);
export const isKnownBemContract = (addr) => typeof addr === 'string' && KNOWN_BEM_CONTRACTS.some((k) => k.contract === addr.toLowerCase());
/** A test token's symbol or name must never look like BEM. */
export const looksLikeBem = (text) => typeof text === 'string' && /bem/i.test(text);

export const BEM_TRANSFER_CONFIG = deepFreeze({
  format: CONFIG_FORMAT,
  mode: 'production',     // production transfers are disabled in code; see PRODUCTION_TRANSFERS_PERMITTED_IN_CODE
  token: {
    symbol: 'BEM',
    chainId: null,        // OWNER: chain ID the BEM token lives on
    contract: null,       // OWNER: BEM token contract address on that chain
    decimals: null,       // OWNER: token decimals (integer 0..36)
    nativeSymbol: null,   // optional: fee currency symbol for display, e.g. as the chain documents it
    source: null,         // OWNER: where these values are published (primary source)
  },
  verification: null,     // OWNER: one verification source; see docs/WALLET.md
  transfers: { enabled: false },
  ownerReview: null,      // OWNER: { reviewer, reviewedOn: 'YYYY-MM-DD', configDigest }
});

/** keccak256 of the canonical JSON of the config without ownerReview. */
export function configDigest(config) {
  const { ownerReview, ...rest } = config ?? {};
  return keccak256(canonicalJson(rest));
}

const isInt = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;
const lowerAddr = (v) => { const r = parseAddress(v); return r.ok && r.address === v ? r.address : null; };

/** Validate the verification section. Returns { ok, missing, problems }. */
export function checkVerificationConfig(v) {
  const missing = []; const problems = [];
  if (v === null || v === undefined) return { ok: false, missing: ['verification'], problems };
  if (typeof v !== 'object') return { ok: false, missing, problems: ['verification must be an object'] };
  if (!isInt(v.chainId, 1, Number.MAX_SAFE_INTEGER)) missing.push('verification.chainId');
  if (!nonEmpty(v.source)) missing.push('verification.source (who publishes this list or registry, and where)');
  // This is an explicit owner-reviewed change of file format, never a fallback for a bad copy.
  if (v.renewal !== undefined && (v.kind !== 'signed-allowlist' || v.renewal !== 'overlap-v1' || !isAcceptedTestChain(v.chainId))) {
    problems.push("verification.renewal requires 'overlap-v1' on a signed BSC Testnet allowlist");
  }
  if (v.kind === 'onchain-registry') {
    if (!lowerAddr(v.registry)) missing.push('verification.registry (lowercase 0x address)');
    if (typeof v.registryCodeHash !== 'string' || !/^0x[0-9a-f]{64}$/.test(v.registryCodeHash)) missing.push('verification.registryCodeHash (keccak256 of the registry runtime code)');
    if (!nonEmpty(v.functionSignature)) missing.push('verification.functionSignature, e.g. the owner-defined view function taking (address) and returning (bool)');
    else if (!/^[A-Za-z_][A-Za-z0-9_]*\(address\)$/.test(v.functionSignature)) problems.push('verification.functionSignature must take exactly one address argument');
    if (typeof v.selector !== 'string' || !/^0x[0-9a-f]{8}$/.test(v.selector)) missing.push('verification.selector');
    else if (nonEmpty(v.functionSignature) && selectorOf(v.functionSignature) !== v.selector) problems.push('verification.selector does not match functionSignature');
    if (v.returns !== 'bool') problems.push("verification.returns must be 'bool'");
    if (!isInt(v.maxBlockAgeSeconds, 1, 3600)) missing.push('verification.maxBlockAgeSeconds (1..3600)');
    const urls = Array.isArray(v.rpcUrls) ? v.rpcUrls : [];
    if (!Array.isArray(v.rpcUrls)) problems.push('verification.rpcUrls must be a list (may be empty)');
    for (const u of urls) { try { const p = new URL(u); if (p.protocol !== 'https:') problems.push(`verification.rpcUrls: ${p.host} must use https`); } catch { problems.push('verification.rpcUrls has an invalid URL'); } }
    if (typeof v.useWalletReader !== 'boolean') missing.push('verification.useWalletReader (true/false)');
    const readers = urls.length + (v.useWalletReader ? 1 : 0);
    if (!isInt(v.minAgreeingReaders, 1, 10)) missing.push('verification.minAgreeingReaders (1..10)');
    else if (readers < v.minAgreeingReaders) problems.push(`verification has ${readers} reader(s) but needs ${v.minAgreeingReaders} agreeing`);
  } else if (v.kind === 'signed-allowlist') {
    if (!nonEmpty(v.issuer)) missing.push('verification.issuer (key id)');
    if (typeof v.publicKeyHex !== 'string' || !/^0x[0-9a-f]{64}$/.test(v.publicKeyHex)) missing.push('verification.publicKeyHex (owner Ed25519 public key, 32 bytes)');
    if (!lowerAddr(v.tokenContract)) missing.push('verification.tokenContract (lowercase 0x address)');
    if (!Array.isArray(v.documentUrls) || v.documentUrls.length === 0) missing.push('verification.documentUrls (one or more https URLs of the same signed document)');
    else for (const u of v.documentUrls) { try { if (new URL(u).protocol !== 'https:') problems.push('verification.documentUrls must use https'); } catch { problems.push('verification.documentUrls has an invalid URL'); } }
    if (!isInt(v.maxDocumentAgeSeconds, 60, 31 * 86400)) missing.push('verification.maxDocumentAgeSeconds (60..2678400)');
    if (!isInt(v.minSequence, 0, Number.MAX_SAFE_INTEGER)) missing.push('verification.minSequence (owner-set, refuses older lists)');
  } else {
    problems.push("verification.kind must be 'onchain-registry' or 'signed-allowlist'");
  }
  return { ok: missing.length === 0 && problems.length === 0, missing, problems };
}

/**
 * Evaluate a config. transfersEnabled is true only in TESTNET mode, when every canonical value is
 * present and valid, the chain is not a refused mainnet chain and shares nothing with the production
 * config, the verification source is valid and bound to the token's chain (and token, for allowlists),
 * transfers.enabled is true, and ownerReview matches the digest of exactly these values (mode included).
 * In production mode transfersEnabled is always false (disabled in code).
 * @param {object} config
 * @param {object} [opts] { production: the production config, for the "shares nothing" checks }
 */
export function evaluateConfig(config = BEM_TRANSFER_CONFIG, { production = BEM_TRANSFER_CONFIG } = {}) {
  const missing = []; const problems = [];
  const invalid = (msg) => Object.freeze({ status: 'INVALID', mode: config?.mode ?? null, transfersEnabled: false, verificationReady: false, missing: Object.freeze([]), problems: Object.freeze([msg]), reviewMatches: false, digest: configDigest(config) });
  if (!config || config.format !== CONFIG_FORMAT) return invalid(`format must be ${CONFIG_FORMAT}`);
  if (!CONFIG_MODES.includes(config.mode)) return invalid("mode must be 'production' or 'testnet'");
  const testnet = config.mode === 'testnet';
  const t = config.token ?? {};
  if (testnet) {
    const n = config.network ?? {};
    if (!nonEmpty(n.name)) missing.push('network.name (the test network, as its official docs name it)');
    let urlOk = false; try { urlOk = new URL(n.officialSource).protocol === 'https:'; } catch { urlOk = false; }
    if (!urlOk) missing.push('network.officialSource (https page of the official docs giving this chain ID as a test network)');
    if (n.isTestnet !== true) missing.push('network.isTestnet (owner confirms true)');
    if (t.kind !== TEST_TOKEN_KIND) missing.push(`token.kind ('${TEST_TOKEN_KIND}': an owner-deployed test token that is NOT BEM)`);
    if (!nonEmpty(t.symbol)) missing.push('token.symbol (the test token symbol, e.g. as deployed; never BEM)');
    else if (looksLikeBem(t.symbol)) problems.push('token.symbol looks like BEM; a test token must never use the BEM name');
    if (isKnownBemContract(t.contract) || isKnownBemContract(config.verification?.tokenContract)) problems.push('token contract is a known BEM contract; testnet mode only accepts an owner-deployed test token that is NOT BEM');
  }
  if (!isInt(t.chainId, 1, Number.MAX_SAFE_INTEGER)) missing.push('token.chainId');
  if (!lowerAddr(t.contract)) missing.push('token.contract (lowercase 0x address)');
  if (!isInt(t.decimals, 0, 36)) missing.push('token.decimals (0..36)');
  if (!nonEmpty(t.source)) missing.push('token.source (primary source for the token values)');
  const v = checkVerificationConfig(config.verification);
  missing.push(...v.missing); problems.push(...v.problems);
  if (v.ok && isInt(t.chainId, 1, Number.MAX_SAFE_INTEGER) && config.verification.chainId !== t.chainId) problems.push('verification.chainId differs from token.chainId');
  if (v.ok && config.verification.kind === 'signed-allowlist' && lowerAddr(t.contract) && config.verification.tokenContract !== t.contract) problems.push('verification.tokenContract differs from token.contract');
  let mainnet = false; let otherChain = false;
  if (testnet) {
    for (const id of [t.chainId, config.verification?.chainId]) if (isRefusedMainnet(id)) { mainnet = true; problems.push(`chain ${id} is a refused mainnet chain; testnet mode never accepts it`); }
    for (const id of new Set([t.chainId, config.verification?.chainId])) if (isInt(id, 1, Number.MAX_SAFE_INTEGER) && !isRefusedMainnet(id) && !isAcceptedTestChain(id)) { otherChain = true; problems.push(`chain ${id} is not an accepted test network; testnet mode accepts only ${ACCEPTED_TEST_NETWORKS.map((n) => `${n.chainId} (${n.name})`).join(', ')}`); }
    const pt = production?.token ?? {}; const pv = production?.verification ?? {};
    if (pt.chainId != null && t.chainId === pt.chainId) problems.push('testnet chain ID equals the production chain ID');
    if (pt.contract != null && t.contract === pt.contract) problems.push('testnet token contract equals the production token contract');
    const v2 = config.verification ?? {};
    if (pv.registry != null && v2.registry === pv.registry) problems.push('testnet registry equals the production registry');
    if (pv.publicKeyHex != null && v2.publicKeyHex === pv.publicKeyHex) problems.push('testnet allowlist key equals the production key; use a separate test key');
  }
  const valuesOk = missing.length === 0 && problems.length === 0;
  const enabledFlag = config.transfers?.enabled === true;
  const r = config.ownerReview;
  const reviewOk = Boolean(r) && nonEmpty(r.reviewer) && /^\d{4}-\d{2}-\d{2}$/.test(r.reviewedOn ?? '') && r.configDigest === configDigest(config);
  let status;
  if (!testnet && !PRODUCTION_TRANSFERS_PERMITTED_IN_CODE) status = 'PRODUCTION_DISABLED_IN_CODE';
  else if (mainnet) status = 'MAINNET_CHAIN_REFUSED';
  else if (otherChain) status = 'TEST_CHAIN_NOT_ACCEPTED';
  else if (!valuesOk) status = missing.length ? 'MISSING_OWNER_VALUES' : 'INVALID';
  else if (!enabledFlag) status = 'DISABLED_BY_CONFIG';
  else if (!reviewOk) status = 'NOT_REVIEWED';
  else status = 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS';
  return Object.freeze({
    status, mode: config.mode, transfersEnabled: testnet && status === 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS', verificationReady: v.ok,
    missing: Object.freeze(missing), problems: Object.freeze(problems),
    reviewMatches: reviewOk, digest: configDigest(config),
  });
}
