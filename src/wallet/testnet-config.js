// BEM TESTNET configuration (src/wallet/). Separate from the production config in config.js.
//
// This is the only configuration that can ever allow a user-confirmed transfer, and only on a test
// network the OWNER declares here with an official source. The owner reviewed the TMTEST settings for chain 97.
// Only an explicit owner action in the test wallet can confirm a transfer.
//
// The token here is an OWNER-DEPLOYED TEST TOKEN, NOT BEM. TapeOut's team said on 2026-12-20 that
// there is no official public BEM testnet, so the testnet flow is tested with a token the owner
// deploys themselves from contracts/TapeMindTestToken.sol (name "TapeMind Test Token - NOT BEM",
// symbol TMTEST). Testnet mode refuses token.kind other than 'owner-test-token-not-bem', any symbol
// containing "BEM", and the known BEM contracts (KNOWN_BEM_CONTRACTS in config.js).
//
// Testnet mode refuses known mainnet chain IDs (REFUSED_MAINNET_CHAINS in config.js), refuses any
// chain ID, token contract, registry or allowlist key shared with the production config, and its
// review digest includes mode: 'testnet', so a testnet review can never enable production (which is
// disabled in code anyway). See docs/WALLET_TESTNET.md for the checklist and the browser QA procedure.

import { CONFIG_FORMAT, deepFreeze } from './config.js';

export const BEM_TESTNET_CONFIG = deepFreeze({
  format: CONFIG_FORMAT,
  mode: 'testnet',
  // OWNER CHOICE (2026-12-20): BSC Testnet, chain ID 97, fee coin tBNB (the owner's own message). The
  // name, chain ID and fee coin symbol match BNB Chain's docs page in officialSource, read 2026-12-20.
  // Testnet mode accepts no other chain (ACCEPTED_TEST_NETWORKS in config.js).
  network: {
    name: 'BSC Testnet',   // as BNB Chain's docs name it
    isTestnet: true,       // the owner's message names it as the test network; the official page lists it as Testnet
    officialSource: 'https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/',
  },
  token: {
    kind: 'owner-test-token-not-bem', // contracts/TapeMindTestToken.sol, deployed by the owner: NOT BEM
    symbol: 'TMTEST',      // fixed in the reviewed source
    chainId: 97,           // BSC Testnet, per officialSource (owner's choice of network; not a mainnet)
    // Deployed by the owner's MetaMask account on 2026-12-20 (tx 0xceeb9064…eae1e, block 149549283). Filled only
    // after BscScan Testnet showed "Source Code Verified (Exact Match)" and on-chain reads returned the
    // expected name, symbol, decimals and total supply.
    contract: '0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef',
    decimals: 8,           // fixed in the reviewed source
    nativeSymbol: 'tBNB',  // BSC Testnet fee coin, per officialSource (display only)
    source: 'https://testnet.bscscan.com/address/0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF#code',
  },
  // Recipient source: the owner-signed allowlist (TapeOut publishes no registry or allowlist). It proves
  // only that the owner listed an exact address for chain 97 and the TMTEST contract; not identity,
  // KYC or trustworthiness. The owner makes the key and signs on their own machine.
  verification: {
    kind: 'signed-allowlist',
    chainId: 97,
    issuer: 'tapemind-owner-bsc-testnet-1', // key id (safe default; the owner may rename it before signing)
    publicKeyHex: '0xdffbcc428022a16317322fc339e7cbcd30a8d60d4294786401e3cd9fd210e31c',                    // OWNER: Ed25519 PUBLIC key from `wallet:tools pubkey-hex public.pem`
    tokenContract: '0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef', // the deployed TMTEST contract (same as token.contract)
    documentUrls: ['https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json'],                    // OWNER: https URL(s) where the owner hosts allowlist.json
    maxDocumentAgeSeconds: 604800,          // 7 days (safe default)
    minSequence: 1,                         // safe default; raise it to refuse older lists
    source: 'Owner-signed TapeMind allowlist for BSC Testnet (signed by the owner on their own machine)',
  },
  transfers: { enabled: true },  // enabled by the owner for BSC Testnet QA Phase 2, 2026-12-20 (set back to false if any check fails)
  ownerReview: { reviewer: 'meftaa (project owner), approved in chat', reviewedOn: '2026-12-20', configDigest: '0xb31ba28df8b96967932c3c9c16bd80889cef8a134f63a596803ad494520e45a4' },
});
