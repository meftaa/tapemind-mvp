// Browser glue for src/web/wallet.html. Every action here starts from a click by the user.
// DOM text is set with textContent only. No storage, no timers, no logging of wallet data.
// Not exercised in a real browser during the build; the logic it calls is tested offline.

import { BEM_TRANSFER_CONFIG, evaluateConfig, REFUSED_MAINNET_CHAINS } from './config.js';
import { BEM_TESTNET_CONFIG } from './testnet-config.js';
import { watchWallets, selectWallet } from './providers.js';
import { createWalletConnection } from './connection.js';
import { verifyRecipient } from './verification.js';
import { preflightTransfer, createUserConfirmation, submitConfirmedTransfer } from './transfer.js';
import { describeConnection, describeVerification, describeConfirmation } from './view.js';

// The page chooses between the two fixed configs only. Production transfers are disabled in code,
// so changing this attribute cannot enable them; testnet mode refuses mainnet chains.
const mode = document.body.dataset.walletMode === 'testnet' ? 'testnet' : 'production';
const config = mode === 'testnet' ? BEM_TESTNET_CONFIG : BEM_TRANSFER_CONFIG;
// Pause both wallet pages on the demo and its Netlify deploy aliases while
// the earlier origin warning is reviewed. No query or form can lift the hold.
const host = window.location.hostname.toLowerCase().replace(/\.+$/, '');
const demo = 'tapemind-demo.netlify.app';
const held = host === 'tapemind.xyz' || host === 'www.tapemind.xyz' || host === demo || host.endsWith('--' + demo);
const $ = (id) => document.getElementById(id);
let list = { wallets: [] };
let chosenId = null;
let connection = null;
let prepared = null;
let busy = false;

function kv(dl, lines) {
  dl.replaceChildren();
  for (const [k, v] of lines) { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); }
}

function clearDownstream() {
  prepared = null;
  $('confirmCard').hidden = true;
  $('sendResult').textContent = '';
  $('verifyHead').textContent = '';
  $('verifyLines').replaceChildren();
  $('prepareMsg').textContent = '';
}

function renderConfig() {
  const e = evaluateConfig(config);
  $('cfgBadge').textContent = mode === 'testnet'
    ? (e.transfersEnabled ? 'TESTNET ONLY: TRANSFERS ENABLED (USER-CONFIRMED)' : 'TESTNET ONLY: TRANSFERS DISABLED')
    : 'MAINNET TRANSFERS DISABLED';
  $('cfgStatus').textContent = e.transfersEnabled
    ? `Owner-reviewed TESTNET configuration (${config.network.name}, chain ${config.token.chainId}). Each transfer still needs your confirmation here and your signature in the wallet.`
    : (mode === 'production'
      ? 'Mainnet (production) transfers are disabled in the code. No setting on this page can turn them on.'
      : `Transfers are disabled (${e.status}). ${e.missing.length || e.problems.length ? 'The owner has not supplied and approved the testnet values yet.' : 'All testnet values are filled; transfers stay off until the owner sets transfers.enabled and records ownerReview.'} Refused mainnet chain IDs: ${REFUSED_MAINNET_CHAINS.map((c) => c.chainId).join(', ')}.`);
  const ul = $('cfgMissing'); ul.replaceChildren();
  for (const m of [...e.missing, ...e.problems]) { const li = document.createElement('li'); li.textContent = m; ul.append(li); }
}

function renderWallets() {
  const fs = $('walletList');
  for (const el of [...fs.querySelectorAll('label, p')]) el.remove();
  if (list.wallets.length === 0) { const p = document.createElement('p'); p.textContent = 'No browser wallet found. Install or unlock MetaMask or Bitget Wallet, then reload.'; fs.append(p); }
  for (const w of list.wallets) {
    const label = document.createElement('label');
    const input = document.createElement('input'); input.type = 'radio'; input.name = 'wallet'; input.value = w.id; input.checked = w.id === chosenId;
    input.addEventListener('change', () => { chosenId = w.id; $('btnConnect').disabled = Boolean(connection); });
    label.append(input);
    if (w.icon) { const img = document.createElement('img'); img.src = w.icon; img.alt = ''; label.append(img); }
    const span = document.createElement('span');
    span.textContent = w.recognised ? `${w.label}` : (w.source === 'eip6963' ? `${w.label} (other wallet, ${w.rdns})` : w.label);
    label.append(span);
    fs.append(label);
  }
  if (!list.wallets.some((w) => w.id === chosenId)) chosenId = null;
  $('btnConnect').disabled = !chosenId || Boolean(connection);
}

function renderConnection(snap) {
  const d = describeConnection(snap);
  $('connState').textContent = d.state + (d.reason ? ` (${d.reason})` : '');
  kv($('connLines'), d.lines);
  $('btnDisconnect').disabled = !connection;
  $('btnConnect').disabled = !chosenId || Boolean(connection);
}

if (!held) $('btnConnect').addEventListener('click', async () => {
  const w = selectWallet(list, chosenId);
  if (!w || connection) return;
  const expectedChainId = config.token.chainId ?? null;
  const c = createWalletConnection(w, { expectedChainId });
  connection = c;
  c.subscribe((snap) => { clearDownstream(); if (snap.status === 'DISCONNECTED' && connection === c && snap.reason !== null && snap.reason !== 'DISCONNECTED_BY_USER') connection = null; renderConnection(snap); });
  try { await c.connect(); } catch { if (connection === c) connection = null; }
  renderConnection(c.snapshot());
});

if (!held) $('btnDisconnect').addEventListener('click', () => {
  if (!connection) return;
  const c = connection; connection = null;
  c.disconnect();
  clearDownstream();
  renderConnection(c.snapshot()); // shows "Not connected (DISCONNECTED_BY_USER)" (QA Q6, 2026-12-20)
});

async function check() {
  clearDownstream();
  const snap = connection?.snapshot();
  const r = await verifyRecipient({ config, chainId: snap?.chainId ?? null, recipient: $('recipient').value, deps: { walletReader: connection ? (m, p) => connection.read(m, p) : undefined } });
  const d = describeVerification(r);
  $('verifyHead').textContent = d.headline;
  $('verifyHead').className = d.eligible ? 'ok' : 'bad';
  kv($('verifyLines'), [...d.lines, ['Meaning', d.meaning], ...(d.sourceMeaning ? [['This source', d.sourceMeaning]] : [])]);
}

if (!held) $('btnCheck').addEventListener('click', async () => { if (busy) return; busy = true; try { await check(); } finally { busy = false; } });

if (!held) $('btnPrepare').addEventListener('click', async () => {
  if (busy) return; busy = true;
  try {
    clearDownstream();
    const out = await preflightTransfer({ config, connection, recipient: $('recipient').value, amount: $('amount').value });
    if (out.verification) { const d = describeVerification(out.verification); $('verifyHead').textContent = d.headline; $('verifyHead').className = d.eligible ? 'ok' : 'bad'; kv($('verifyLines'), [...d.lines, ['Meaning', d.meaning], ...(d.sourceMeaning ? [['This source', d.sourceMeaning]] : [])]); }
    if (!out.ok) { $('prepareMsg').textContent = out.reasons.join(' '); return; }
    prepared = out.prepared;
    const v = describeConfirmation(prepared);
    $('confirmTitle').textContent = v.title;
    kv($('confirmLines'), v.lines);
    $('confirmNote').textContent = `${v.note} ${v.meaning}`;
    $('btnConfirm').disabled = false;
    $('confirmCard').hidden = false;
  } finally { busy = false; }
});

if (!held) $('btnCancel').addEventListener('click', () => clearDownstream());

if (!held) $('btnConfirm').addEventListener('click', async (event) => {
  if (busy || !prepared) return;
  busy = true;
  const p = prepared; prepared = null; // one click, one attempt
  try {
    let confirmation;
    try { confirmation = createUserConfirmation(p, event, { userActivation: navigator.userActivation }); }
    catch (e) { $('sendResult').textContent = e.message; return; }
    $('sendResult').textContent = 'Check your wallet: approve and sign there, or reject.';
    const r = await submitConfirmedTransfer({ prepared: p, confirmation, config, connection });
    $('sendResult').textContent = r.status === 'SUBMITTED_BY_WALLET' ? `${r.message} Transaction hash: ${r.transactionHash}` : r.message;
  } finally { busy = false; $('btnConfirm').disabled = true; }
});

if (held) {
  document.body.dataset.walletHold = 'review';
  $('cfgBadge').textContent = 'WALLET PAUSED';
  $('cfgStatus').textContent = 'Wallet access is paused during review of a site warning. Do not connect or sign.';
  for (const id of ['walletList','recipient','amount','btnConnect','btnDisconnect','btnCheck','btnPrepare','btnConfirm']) {
    $(id).disabled = true;
  }
  $('confirmCard').hidden = true;
  document.querySelector('.wallet-grid').hidden = true;
} else {
  renderConfig();
  watchWallets(window, (l) => { list = l; renderWallets(); });
  renderConnection(null);
}
