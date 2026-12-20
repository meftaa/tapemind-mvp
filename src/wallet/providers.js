// Wallet provider discovery for the wallet feature (src/wallet/). Browser-facing, but the logic
// is pure so that it can be tested offline with mock providers.
//
// Sources, in order of preference:
//   1. EIP-6963 announcements (https://eips.ethereum.org/EIPS/eip-6963): each wallet announces
//      { info: { uuid, name, icon, rdns }, provider }. rdns and name are self-reported by the
//      extension; EIP-6963 itself warns that they can be imitated. This page cannot prove which
//      extension sent an announcement.
//   2. Bitget Wallet's documented legacy namespace, window.bitkeep.ethereum
//      (https://web3.bitget.com/en/docs/provider-api/eth.html).
//   3. The generic legacy window.ethereum object. It is shown as an unidentified browser wallet,
//      never as MetaMask: other wallets also set flags such as isMetaMask on it.
//
// The same provider object found by two routes is listed once (first route wins). Nothing is
// requested from any provider here: discovery reads objects that the page already has.

// Recognised wallets. The label is shown only when the self-reported identifier matches; it is a
// display hint, not proof of identity. Bitget's EIP-6963 rdns was not found in Bitget's docs, so it
// is left out; Bitget is recognised by its documented legacy namespace only.
export const RECOGNISED = Object.freeze([
  Object.freeze({
    key: 'metamask', label: 'MetaMask', rdns: 'io.metamask',
    source: 'EIP-6963 rdns. MetaMask docs (Connect to a Snap) detect wallets by rdns and show io.metamask.flask for MetaMask Flask. The value io.metamask for the regular extension was not found quoted on a MetaMask page during this build: confirm it before relying on the label.',
  }),
  Object.freeze({
    key: 'bitget', label: 'Bitget Wallet', legacyPath: 'bitkeep.ethereum',
    source: 'Bitget Wallet docs: window.bitkeep.ethereum (https://web3.bitget.com/en/docs/provider-api/eth.html).',
  }),
]);

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RDNS = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const ICON = /^data:image\/(png|svg\+xml|webp|jpeg|gif)[;,]/i;
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;

const isProvider = (p) => Boolean(p) && (typeof p === 'object' || typeof p === 'function') && typeof p.request === 'function';
const cleanName = (s) => (typeof s === 'string' ? s.replace(CONTROL, '').trim().slice(0, 64) : '');

/** Validate one EIP-6963 announcement detail. Returns { ok, info, provider } or { ok: false, reason }. */
export function readAnnouncement(detail) {
  if (!detail || typeof detail !== 'object') return { ok: false, reason: 'announcement has no detail object' };
  const { info, provider } = detail;
  if (!info || typeof info !== 'object') return { ok: false, reason: 'announcement has no info' };
  if (!isProvider(provider)) return { ok: false, reason: 'announcement has no EIP-1193 provider' };
  if (typeof info.uuid !== 'string' || !UUID_V4.test(info.uuid)) return { ok: false, reason: 'announcement uuid is not a UUIDv4' };
  if (typeof info.rdns !== 'string' || !RDNS.test(info.rdns)) return { ok: false, reason: 'announcement rdns is missing or malformed' };
  const name = cleanName(info.name);
  if (!name) return { ok: false, reason: 'announcement name is empty' };
  // Icons are kept only as data: image URIs; the UI shows them with <img>, never inline (EIP-6963 security note).
  const icon = typeof info.icon === 'string' && ICON.test(info.icon) && info.icon.length <= 200_000 ? info.icon : null;
  return { ok: true, info: { uuid: info.uuid.toLowerCase(), name, rdns: info.rdns.toLowerCase(), icon }, provider };
}

/**
 * Build the list of wallets the user can choose from.
 * @param {object} input
 * @param {Array} input.announcements  EIP-6963 event details, in arrival order
 * @param {object} [input.legacy]      { bitkeep: window.bitkeep?.ethereum, ethereum: window.ethereum }
 * @returns {{ wallets: Array, rejected: Array }}
 */
export function buildWalletList({ announcements = [], legacy = {} } = {}) {
  const wallets = [];
  const rejected = [];
  const seenProviders = new Map(); // provider object -> wallet id
  const byUuid = new Map();

  for (const detail of announcements) {
    const a = readAnnouncement(detail);
    if (!a.ok) { rejected.push({ source: 'eip6963', reason: a.reason }); continue; }
    const prev = byUuid.get(a.info.uuid);
    if (prev) {
      if (prev.provider === a.provider) continue; // same wallet announced twice
      // Same uuid on two different providers: EIP-6963 names this as a sign of tampering. Drop both.
      prev.conflict = true;
      rejected.push({ source: 'eip6963', reason: `two different providers announced uuid ${a.info.uuid}` });
      continue;
    }
    if (seenProviders.has(a.provider)) continue;
    const w = {
      id: `eip6963:${a.info.uuid}`, source: 'eip6963', selfReportedName: a.info.name, rdns: a.info.rdns,
      icon: a.info.icon, provider: a.provider, recognised: null, label: a.info.name, conflict: false,
    };
    byUuid.set(a.info.uuid, w);
    seenProviders.set(a.provider, w.id);
    wallets.push(w);
  }

  // Recognition by rdns. If two different wallets claim the same recognised rdns, neither gets the label.
  const metamask = RECOGNISED.find((r) => r.key === 'metamask');
  const claimants = wallets.filter((w) => !w.conflict && w.rdns === metamask.rdns);
  if (claimants.length === 1) { claimants[0].recognised = 'metamask'; claimants[0].label = metamask.label; }
  else if (claimants.length > 1) for (const w of claimants) w.ambiguousRecognition = true;

  if (isProvider(legacy.bitkeep) && !seenProviders.has(legacy.bitkeep)) {
    const w = { id: 'legacy:bitkeep', source: 'legacy-bitkeep', selfReportedName: null, rdns: null, icon: null, provider: legacy.bitkeep, recognised: 'bitget', label: 'Bitget Wallet', conflict: false };
    seenProviders.set(legacy.bitkeep, w.id);
    wallets.push(w);
  } else if (legacy.bitkeep !== undefined && legacy.bitkeep !== null && !isProvider(legacy.bitkeep)) {
    rejected.push({ source: 'legacy-bitkeep', reason: 'window.bitkeep.ethereum is not an EIP-1193 provider' });
  }
  if (isProvider(legacy.ethereum) && !seenProviders.has(legacy.ethereum)) {
    wallets.push({ id: 'legacy:ethereum', source: 'legacy-ethereum', selfReportedName: null, rdns: null, icon: null, provider: legacy.ethereum, recognised: null, label: 'Unidentified browser wallet (window.ethereum)', conflict: false });
  }

  return { wallets: wallets.filter((w) => !w.conflict).map((w) => Object.freeze({ ...w })), rejected };
}

/** Pick exactly the wallet the user chose. No default: an unknown or missing id selects nothing. */
export function selectWallet(list, id) {
  if (typeof id !== 'string') return null;
  return list.wallets.find((w) => w.id === id) ?? null;
}

/**
 * Browser glue: listen for EIP-6963 announcements and ask wallets to announce themselves.
 * Calls onChange(list) whenever the list changes. Returns a stop() function. Uses no timers.
 */
export function watchWallets(win, onChange) {
  const announcements = [];
  const legacy = () => ({ bitkeep: win.bitkeep?.ethereum, ethereum: win.ethereum });
  const emit = () => onChange(buildWalletList({ announcements, legacy: legacy() }));
  const onAnnounce = (ev) => { announcements.push(ev?.detail); emit(); };
  win.addEventListener('eip6963:announceProvider', onAnnounce);
  win.dispatchEvent(new win.Event('eip6963:requestProvider'));
  emit();
  return () => win.removeEventListener('eip6963:announceProvider', onAnnounce);
}
