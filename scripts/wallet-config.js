#!/usr/bin/env node
// Prints the status of a BEM transfer configuration: what is missing, what is wrong, and the digest
// an owner review must record. Offline; reads no wallet or chain.
//   node scripts/wallet-config.js            production config (src/wallet/config.js): disabled in code
//   node scripts/wallet-config.js --testnet  testnet config (src/wallet/testnet-config.js)
import { BEM_TRANSFER_CONFIG, evaluateConfig, REFUSED_MAINNET_CHAINS, ACCEPTED_TEST_NETWORKS, PRODUCTION_TRANSFERS_PERMITTED_IN_CODE } from '../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../src/wallet/testnet-config.js';

const testnet = process.argv.includes('--testnet');
const cfg = testnet ? BEM_TESTNET_CONFIG : BEM_TRANSFER_CONFIG;
const e = evaluateConfig(cfg);
console.log(`Config: ${testnet ? 'TESTNET (src/wallet/testnet-config.js)' : 'PRODUCTION / mainnet (src/wallet/config.js)'}`);
console.log(`Status: ${e.status}`);
if (!testnet) console.log(`Production transfers permitted in code: ${PRODUCTION_TRANSFERS_PERMITTED_IN_CODE ? 'yes' : 'no (no config value can change this)'}`);
console.log(`Transfers enabled: ${e.transfersEnabled ? 'yes, user-confirmed testnet transfers only' : 'no'}`);
console.log(`Verification source ready: ${e.verificationReady ? 'yes' : 'no'}`);
if (testnet) {
  for (const m of e.missing) console.log(`  owner value needed: ${m}`);
  for (const p of e.problems) console.log(`  problem: ${p}`);
  console.log(`Refused mainnet chain IDs: ${REFUSED_MAINNET_CHAINS.map((c) => `${c.chainId} (${c.name})`).join(', ')}`);
  console.log(`Accepted test networks (only these): ${ACCEPTED_TEST_NETWORKS.map((n) => `${n.chainId} (${n.name}, ${n.nativeSymbol})`).join(", ")}`);
  console.log(`Config digest (record as ownerReview.configDigest after reviewing exactly these values): ${e.digest}`);
  console.log(`Owner review matches: ${e.reviewMatches ? 'yes' : 'no'}`);
} else {
  console.log('Production (mainnet) values are not being collected. Mainnet stays disabled until a separate, written owner approval and a reviewed code change.');
}
process.exit(e.transfersEnabled ? 0 : 3);
