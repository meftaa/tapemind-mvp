// Plain-text view models for the wallet page (src/wallet/). Pure functions, tested offline.
// They describe state; they never change it.

import { shortAddress, toChecksumAddress } from './address.js';
import { formatUnits } from './transfer.js';
import { TEST_TOKEN_KIND } from './config.js';

export const TEST_TOKEN_LABEL = 'TEST TOKEN - NOT BEM';

const NETWORK_TEXT = {
  UNKNOWN: 'Network not known yet.',
  NO_CONFIGURED_CHAIN: 'No token network is configured yet, so TapeMind cannot say whether this network is right.',
  MATCH: 'Wallet network matches the configured token network.',
};

export function describeConnection(s) {
  if (!s) return { state: 'No wallet selected', lines: [] };
  const lines = [['Wallet', s.walletLabel + (s.recognised ? ' (name reported by the extension)' : '')]];
  if (s.status === 'CONNECTED') {
    lines.push(['Account', shortAddress(s.account)], ['Network', `chain ${s.chainId}`]);
    const n = s.network;
    lines.push(['Network check', n.status === 'MISMATCH'
      ? `Wrong network: the wallet is on chain ${n.chainId}, the token is configured on chain ${n.expectedChainId}. Switch the network in your wallet if you want to continue. TapeMind does not switch it.`
      : NETWORK_TEXT[n.status]]);
  }
  const state = { CONNECTED: 'Connected', CONNECTING: 'Waiting for the wallet…', DISCONNECTED: 'Not connected' }[s.status] ?? s.status;
  return { state, reason: s.reason, lines };
}

export function describeVerification(r) {
  if (!r) return { headline: 'Not checked', lines: [] };
  const headline = {
    VERIFIED: 'Verified by the configured source',
    NOT_VERIFIED: 'Not verified: the configured source does not list this address',
    MALFORMED_ADDRESS: 'Malformed address',
    NOT_CONFIGURED: 'No verification source configured',
    CHAIN_MISMATCH: 'Wrong network for this verification source',
    UNAVAILABLE: 'Verification source unavailable',
    STALE: 'Verification data is too old',
    CONTRADICTORY: 'Verification sources disagree',
    UNTRUSTED: 'Verification data is not trusted',
    UNCERTAIN: 'Verification result is uncertain',
  }[r.status] ?? r.status;
  const lines = [];
  if (r.recipient) lines.push(['Recipient', toChecksumAddress(r.recipient)]);
  if (r.chainId != null) lines.push(['Chain', String(r.chainId)]);
  if (r.source) lines.push(['Source', `${r.source.kind} ${r.source.id} — ${r.source.description}`]);
  lines.push(['Checked at', r.checkedAt]);
  if (r.evidence?.kind === 'onchain-registry') for (const a of r.evidence.readers) lines.push([`Block (${a.reader})`, `${a.block.number} ${a.block.hash}`]);
  if (r.evidence?.kind === 'signed-allowlist') lines.push(['Allowlist', `sequence ${r.evidence.sequence}, issued ${r.evidence.issuedAt}, expires ${r.evidence.expiresAt}`]);
  for (const reason of r.reasons) lines.push(['Why', reason]);
  return { headline, eligible: r.eligible, lines, meaning: r.meaning, sourceMeaning: r.sourceMeaning ?? null };
}

export function describeConfirmation(p) {
  const fee = formatUnits(p.estimatedFee, 18);
  const maxFee = formatUnits(p.maxFee ?? p.estimatedFee, 18);
  const gwei = formatUnits(p.gasPrice, 9);
  const feeUnit = p.feeSymbol ?? `native coin of chain ${p.chainId}`;
  const testToken = p.tokenKind === TEST_TOKEN_KIND;
  return {
    title: `${p.mode === 'testnet' ? 'TESTNET: ' : ''}Send ${p.amount} ${p.tokenSymbol}${testToken ? ` (${TEST_TOKEN_LABEL})` : ''}?`,
    lines: [
      ['Mode', p.mode === 'testnet' ? 'TESTNET ONLY (owner-declared test network)' : String(p.mode)],
      ...(testToken ? [['Token', `${TEST_TOKEN_LABEL}: an owner-deployed test token with no value. It is not TapeOut's BEM.`]] : []),
      ['Network', `${p.networkName ? p.networkName + ', ' : ''}chain ${p.chainId}`],
      ['Token contract', toChecksumAddress(p.tokenContract)],
      ['From', toChecksumAddress(p.from)],
      ['Recipient', toChecksumAddress(p.recipient)],
      ['Recipient status', `${p.verification.status} — ${p.verification.source.kind} ${p.verification.source.id}, checked ${p.verification.checkedAt}`],
      ['Amount', `${p.amount} ${p.tokenSymbol} (${p.amountUnits} base units)`],
      ['Estimated fee', `about ${fee} ${feeUnit} (${p.estimatedGas} gas × ${gwei} gwei = ${p.estimatedFee} wei)`],
      ['Maximum fee', `${maxFee} ${feeUnit} (gas limit ${p.gasLimit ?? p.estimatedGas} × ${gwei} gwei). This gas limit and price are sent to your wallet as its suggested fee; the wallet shows the final fee and may let you change it.`],
      ['Total', `${p.amount} ${p.tokenSymbol} + about ${fee} ${feeUnit} fee (at most ${maxFee} ${feeUnit})`],
      ['Expires', p.expiresAt],
    ],
    note: 'Your wallet will open and ask you to approve and sign this one transaction. TapeMind does not sign or send anything by itself.',
    meaning: p.verification.meaning,
  };
}
