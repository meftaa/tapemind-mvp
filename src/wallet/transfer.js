// BEM transfer preflight, confirmation and the one user-confirmed send (src/wallet/).
//
// Order, with no shortcut:
//   1. preflightTransfer(): config must be owner-reviewed and enabled; wallet connected on the
//      configured chain; amount exact; recipient well-formed; recipient VERIFIED by a fresh check
//      made right now (never a cached result); fee estimated through read-only wallet calls.
//      Only then is a PreparedTransfer created. An unverified or uncertain recipient never gets one.
//   2. The UI shows the confirmation screen (chain, token contract, recipient, verification source
//      and check time, exact amount, estimated fee, total).
//   3. createUserConfirmation() accepts only a trusted click event from the browser (event.isTrusted,
//      which page scripts cannot forge) plus, where the browser offers it, active user activation.
//   4. submitConfirmedTransfer() re-checks everything, verifies the recipient again, and then makes
//      ONE eth_sendTransaction request. The wallet shows its own screen; the user approves and signs
//      there. TapeMind never signs, never sees a key, never stores or logs the result, and never
//      retries. A prepared transfer and a confirmation can each be used once.
// There is no automatic, scheduled, agent-initiated or background send, and no bypass flag.

import { keccak256 } from '../core/keccak.js';
import { canonicalJson } from '../core/hex.js';
import { parseAddress, parseChainId } from './address.js';
import { evaluateConfig, isRefusedMainnet, isAcceptedTestChain } from './config.js';
import { verifyRecipient } from './verification.js';
import { rawProviderOf } from './connection.js';

export const ERC20_TRANSFER_SELECTOR = '0xa9059cbb'; // transfer(address,uint256), checked in tests with keccak
export const PREPARED_FORMAT = 'tapemind-bem-prepared-transfer/1';
export const PREPARED_TTL_MS = 120_000;
/** Extra gas allowed above eth_estimateGas, in percent; the confirmation shows the resulting maximum fee. */
export const GAS_LIMIT_HEADROOM_PERCENT = 10n;
const MAX_UINT256 = (1n << 256n) - 1n;

const PREPARED = new WeakMap();          // prepared object -> exact connection used for the review
const CONFIRMATIONS = new WeakMap();     // confirmation -> prepared
const USED = new WeakSet();              // prepared transfers and confirmations already used

const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const blocked = (code, reasons, extra = {}) => deepFreeze({ ok: false, code, reasons: Array.isArray(reasons) ? reasons : [reasons], ...extra });

// Confirm the wallet's live network as well as its event-driven snapshot.
async function onReviewedNetwork(connection, snapshot) {
  try {
    const current = parseChainId(await connection.read('eth_chainId'));
    return current === snapshot.chainId && isAcceptedTestChain(current)
      && connection.snapshot().generation === snapshot.generation;
  } catch { return false; }
}

function stillReviewed(config, digest) {
  const review = evaluateConfig(config);
  return review.transfersEnabled && review.digest === digest;
}

// Evidence can age while a wallet read is in progress. Check it at the point of use.
function evidenceCurrent(result, source, time) {
  const e = result.evidence;
  if (!Number.isFinite(time) || time < Date.parse(result.checkedAt)) return false;
  if (e.kind === 'signed-allowlist') {
    return time < Date.parse(e.expiresAt)
      && time - Date.parse(e.issuedAt) <= source.maxDocumentAgeSeconds * 1000
      && (e.nextActivationAt === undefined || time < Date.parse(e.nextActivationAt));
  }
  return e.kind === 'onchain-registry' && e.readers.length > 0 &&
    e.readers.every((r) => Math.floor(time / 1000) - r.block.timestamp <= source.maxBlockAgeSeconds);
}

function parseFeeQuantity(value) {
  if (typeof value !== 'string' || !/^0x[1-9a-fA-F][0-9a-fA-F]{0,63}$/.test(value)) throw new Error('Expected a positive RPC quantity.');
  return BigInt(value);
}

/** Exact decimal amount -> integer token units. No rounding: extra digits are refused. */
export function parseTokenAmount(text, decimals) {
  if (typeof text !== 'string' || !/^(0|[1-9][0-9]{0,77})(\.[0-9]{1,77})?$/.test(text)) return { ok: false, message: 'Amount must be a plain decimal number such as 12 or 0.5, with no sign, spaces, commas or exponent.' };
  if (!Number.isSafeInteger(decimals) || decimals < 0 || decimals > 36) return { ok: false, message: 'Token decimals are not configured.' };
  const [whole, frac = ''] = text.split('.');
  if (frac.length > decimals) return { ok: false, message: `Amount has more than ${decimals} decimal places.` };
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0');
  if (units === 0n) return { ok: false, message: 'Amount must be more than zero.' };
  if (units > MAX_UINT256) return { ok: false, message: 'Amount is too large.' };
  return { ok: true, units };
}

/** Integer units -> exact decimal text. */
export function formatUnits(units, decimals) {
  const u = BigInt(units); const d = BigInt(decimals);
  const s = u.toString().padStart(Number(d) + 1, '0');
  const whole = decimals === 0 ? s : s.slice(0, -decimals);
  const frac = decimals === 0 ? '' : s.slice(-decimals).replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole;
}

/** ABI data for ERC-20 transfer(recipient, units). */
export function encodeErc20Transfer(recipient, units) {
  return ERC20_TRANSFER_SELECTOR + recipient.slice(2).padStart(64, '0') + BigInt(units).toString(16).padStart(64, '0');
}

/**
 * Preflight. Returns { ok: true, prepared } or { ok: false, code, reasons, verification? }.
 * Every call checks the recipient again; nothing from an earlier call is reused.
 */
export async function preflightTransfer({ config, connection, recipient, amount, deps = {} } = {}) {
  const now = deps.now ?? (() => Date.now());
  const evaluation = evaluateConfig(config);
  if (!evaluation.transfersEnabled) return blocked('TRANSFERS_DISABLED', [`Transfers are disabled (${evaluation.status}).`, ...evaluation.missing.map((m) => `Owner value needed: ${m}`), ...evaluation.problems], { configStatus: evaluation.status });
  const snap = connection?.snapshot?.();
  if (!snap || snap.status !== 'CONNECTED' || !rawProviderOf(connection)) return blocked('NOT_CONNECTED', 'Connect a wallet first.');
  const token = config.token;
  if (isRefusedMainnet(snap.chainId)) return blocked('MAINNET_CHAIN_REFUSED', `Your wallet is on chain ${snap.chainId}, a mainnet. TapeMind refuses mainnet transfers. Switch your wallet to the configured test network yourself if you want to continue.`);
  if (snap.chainId !== token.chainId) return blocked('WRONG_NETWORK', `Your wallet is on chain ${snap.chainId}; the token is configured on chain ${token.chainId}. Switch the network in your wallet if you want to continue. TapeMind does not switch it.`);
  if (config.mode === 'testnet' && !isAcceptedTestChain(snap.chainId)) return blocked('TEST_CHAIN_NOT_ACCEPTED', `Chain ${snap.chainId} is not an accepted test network. Nothing was prepared.`);
  const amt = parseTokenAmount(amount, token.decimals);
  if (!amt.ok) return blocked('BAD_AMOUNT', amt.message);
  const rp = parseAddress(recipient);
  if (!rp.ok) return blocked('MALFORMED_RECIPIENT', rp.message);
  if (rp.address === token.contract) return blocked('RECIPIENT_IS_TOKEN_CONTRACT', 'The recipient is the token contract itself; tokens sent there are usually lost.');

  const generation = snap.generation;
  const verification = await verifyRecipient({ config, chainId: snap.chainId, recipient: rp.address, deps: { ...deps, now, walletReader: (m, p) => connection.read(m, p) } });
  const after = connection.snapshot();
  if (after.generation !== generation || after.status !== 'CONNECTED') return blocked('STATE_CHANGED', 'The wallet account or network changed during the check. Start again.');
  if (!verification.eligible || verification.recipient !== rp.address || verification.chainId !== snap.chainId) {
    return blocked('RECIPIENT_NOT_VERIFIED', [`Recipient status: ${verification.status}. A transfer can be prepared only for a recipient the configured source verifies.`, ...verification.reasons], { verification });
  }

  if (!await onReviewedNetwork(connection, snap)) return blocked('STATE_CHANGED', 'Could not confirm the current wallet network. Start again.');
  const data = encodeErc20Transfer(rp.address, amt.units);
  const call = { from: snap.account, to: token.contract, data, value: '0x0' };
  let gas; let gasPrice;
  try {
    gas = parseFeeQuantity(await connection.read('eth_estimateGas', [call]));
    gasPrice = parseFeeQuantity(await connection.read('eth_gasPrice', []));
  } catch {
    return blocked('FEE_ESTIMATE_UNAVAILABLE', 'The fee could not be estimated (for example, the balance may be too low). Nothing was prepared.', { verification });
  }
  // The gas limit and price shown here are also put in the transaction (QA 2026-12-20: without fee fields
  // MetaMask chose 1 gwei while eth_gasPrice said 0.1 gwei, so the shown fee was 10x too low).
  const gasLimit = (gas * (100n + GAS_LIMIT_HEADROOM_PERCENT) + 99n) / 100n;
  if (gasLimit * gasPrice > MAX_UINT256) return blocked('FEE_ESTIMATE_UNAVAILABLE', 'The maximum fee is out of range.', { verification });
  if (!await onReviewedNetwork(connection, snap)) return blocked('STATE_CHANGED', 'The wallet account or network changed during the check. Start again.');
  if (!stillReviewed(config, evaluation.digest)) return blocked('CONFIG_CHANGED', 'Configuration changed during the check. Start again.');

  const preparedAt = now();
  if (!evidenceCurrent(verification, config.verification, preparedAt)) return blocked('RECIPIENT_NOT_VERIFIED', 'The verification window changed. Start again.');
  const body = {
    format: PREPARED_FORMAT, mode: config.mode, networkName: config.network?.name ?? null, chainId: token.chainId, tokenKind: token.kind ?? null, tokenSymbol: token.symbol, tokenContract: token.contract, decimals: token.decimals,
    from: snap.account, recipient: rp.address, amountUnits: amt.units.toString(), amount: formatUnits(amt.units, token.decimals),
    data, estimatedGas: gas.toString(), gasLimit: gasLimit.toString(), gasPrice: gasPrice.toString(), estimatedFee: (gas * gasPrice).toString(), maxFee: (gasLimit * gasPrice).toString(),
    feeSymbol: token.nativeSymbol ?? null,
    verification: { status: verification.status, source: verification.source, checkedAt: verification.checkedAt, evidence: verification.evidence, bindingDigest: verification.bindingDigest, meaning: verification.meaning },
    walletId: snap.walletId, generation, configDigest: evaluation.digest,
    preparedAt: new Date(preparedAt).toISOString(), expiresAt: new Date(preparedAt + PREPARED_TTL_MS).toISOString(),
  };
  const prepared = deepFreeze({ ...body, digest: keccak256(canonicalJson(body)) });
  PREPARED.set(prepared, connection);
  return deepFreeze({ ok: true, prepared, verification });
}

export class ConfirmationError extends Error {
  constructor(message, code) { super(message); this.name = 'ConfirmationError'; this.code = code; }
}

/**
 * Record the user's explicit confirmation of one prepared transfer.
 * @param {object} prepared  from preflightTransfer()
 * @param {object} event     the browser click event on the confirm button
 * @param {object} [env]     { userActivation } (navigator.userActivation where the browser has it)
 */
export function createUserConfirmation(prepared, event, env = {}) {
  if (!PREPARED.has(prepared)) throw new ConfirmationError('This transfer was not prepared by the preflight.', 'NOT_PREPARED');
  if (USED.has(prepared)) throw new ConfirmationError('This transfer was already used.', 'ALREADY_USED');
  if (!event || event.isTrusted !== true || event.type !== 'click') throw new ConfirmationError('Confirmation needs a real click by the user on the confirm button.', 'NO_TRUSTED_USER_CLICK');
  if (env.userActivation && env.userActivation.isActive !== true) throw new ConfirmationError('The browser reports no active user action.', 'NO_USER_ACTIVATION');
  const confirmation = Object.freeze({ digest: prepared.digest });
  CONFIRMATIONS.set(confirmation, prepared);
  return confirmation;
}

/**
 * Send one confirmed transfer through the user's wallet. Returns a result object; never retries.
 * Result statuses: SUBMITTED_BY_WALLET (the wallet returned a transaction hash), REJECTED_IN_WALLET,
 * NOT_SENT (refused before the wallet was asked), OUTCOME_UNKNOWN (wallet error after the request).
 */
export async function submitConfirmedTransfer({ prepared, confirmation, config, connection, deps = {} } = {}) {
  const now = deps.now ?? (() => Date.now());
  const refuse = (code, message) => deepFreeze({ status: 'NOT_SENT', code, message });
  if (!PREPARED.has(prepared)) return refuse('NOT_PREPARED', 'This transfer was not prepared by the preflight.');
  if (!confirmation || CONFIRMATIONS.get(confirmation) !== prepared || confirmation.digest !== prepared.digest) return refuse('NOT_CONFIRMED', 'No matching user confirmation.');
  if (USED.has(prepared) || USED.has(confirmation)) return refuse('ALREADY_USED', 'This transfer or confirmation was already used.');
  USED.add(prepared); USED.add(confirmation); // single use from here on, whatever happens next

  if (PREPARED.get(prepared) !== connection) return refuse('STATE_CHANGED', 'The original connection is required. Start again.');
  if (!stillReviewed(config, prepared.configDigest)) return refuse('CONFIG_CHANGED', 'Transfers are disabled or the configuration changed since preparation.');
  if (now() >= Date.parse(prepared.expiresAt)) return refuse('EXPIRED', 'The confirmation screen expired. Prepare the transfer again.');
  const snap = connection?.snapshot?.();
  const raw = rawProviderOf(connection);
  if (snap && isRefusedMainnet(snap.chainId)) return refuse('MAINNET_CHAIN_REFUSED', 'The wallet is on a mainnet chain. Nothing was sent.');
  if (snap && snap.status === 'CONNECTED' && config.mode === 'testnet' && !isAcceptedTestChain(snap.chainId)) return refuse('TEST_CHAIN_NOT_ACCEPTED', 'The wallet is not on an accepted test network. Nothing was sent.');
  if (!snap || !raw || snap.status !== 'CONNECTED' || snap.generation !== prepared.generation || snap.account !== prepared.from || snap.chainId !== prepared.chainId || snap.walletId !== prepared.walletId) {
    return refuse('STATE_CHANGED', 'The wallet, account or network changed since preparation.');
  }
  const again = await verifyRecipient({ config, chainId: snap.chainId, recipient: prepared.recipient, deps: { ...deps, now, walletReader: (m, p) => connection.read(m, p) } });
  if (!again.eligible || again.recipient !== prepared.recipient) return refuse('RECIPIENT_NOT_VERIFIED', `Recipient status changed to ${again.status}. Nothing was sent.`);
  const previous = prepared.verification.evidence;
  if (previous.kind === 'signed-allowlist' && (previous.sequence !== again.evidence.sequence || previous.documentDigest !== again.evidence.documentDigest)) {
    return refuse('ALLOWLIST_CHANGED', 'The signed list changed. Prepare a new review.');
  }
  if (!await onReviewedNetwork(connection, snap) || connection.snapshot().generation !== prepared.generation) {
    return refuse('STATE_CHANGED', 'Could not confirm the original wallet and network. Nothing was sent.');
  }
  if (!stillReviewed(config, prepared.configDigest)) return refuse('CONFIG_CHANGED', 'Configuration changed during the check. Nothing was sent.');
  const checkedAt = now();
  if (checkedAt < Date.parse(prepared.preparedAt) || checkedAt >= Date.parse(prepared.expiresAt) || !evidenceCurrent(again, config.verification, checkedAt)) {
    return refuse('EXPIRED', 'The confirmation or verification window changed. Prepare a new review.');
  }

  // The gas limit and price the user confirmed are sent as the wallet's suggested fee. The wallet still shows
  // the final fee on its own screen and may let the user change it there.
  const tx = { from: prepared.from, to: prepared.tokenContract, data: prepared.data, value: '0x0', gas: '0x' + BigInt(prepared.gasLimit).toString(16), gasPrice: '0x' + BigInt(prepared.gasPrice).toString(16) };
  try {
    const hash = await raw.request({ method: 'eth_sendTransaction', params: [tx] });
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) return deepFreeze({ status: 'OUTCOME_UNKNOWN', code: 'UNEXPECTED_WALLET_ANSWER', message: 'The wallet answered without a transaction hash. Check the wallet activity before trying anything again.' });
    return deepFreeze({ status: 'SUBMITTED_BY_WALLET', transactionHash: hash.toLowerCase(), message: 'Your wallet signed and submitted the transaction. TapeMind has not checked whether it was included in a block.' });
  } catch (e) {
    if (e?.code === 4001) return deepFreeze({ status: 'REJECTED_IN_WALLET', code: 'REJECTED_BY_USER', message: 'You rejected the transaction in the wallet. Nothing was sent.' });
    return deepFreeze({ status: 'OUTCOME_UNKNOWN', code: 'WALLET_ERROR', message: 'The wallet reported an error. Check the wallet activity before trying anything again. TapeMind does not retry.' });
  }
}
