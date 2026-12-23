// TapeMind web UI. Everything runs in the browser; there is no backend and nothing is stored
// server-side. All on-chain strings are rendered with textContent, never as HTML.

import { NETWORKS, LIVE_EXAMPLES, SOURCES } from '../core/networks.js';
import { MOCK_SCENARIOS, MOCK_PROCESSOR } from '../core/mocknode.js';
import { EXAMPLE_SPECS, exampleSpec } from '../core/examples.js';
import { normalizeSpec, BUILTINS } from '../core/spec.js';
import { createSession } from '../core/session.js';
import { verifyCircuit, verifyNetlistLocally, APP, DISCLAIMER, STATUS, STATUS_LABEL, VERIFY_LIMITS } from '../core/verify.js';
import { buildReport, renderText, reportJson } from '../core/report.js';
import { runWatchChecks, WATCH_LIMITS } from '../core/watcher.js';
import { readinessChecklist, GUARDIAN_NOTE, FORMAL_LIMITS } from '../core/readiness.js';
import { validateRpcUrl } from '../core/rpc.js';
import { checkedAddress, checkHeader } from '../core/public-inspector.js';
import { hexToBytes, parseUint } from '../core/hex.js';
import { initOsUi } from './os-ui.js';
import { initI18n, tabMeta, onLangChange, t } from './i18n.js';

const $ = (id) => document.getElementById(id);
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) n.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return n;
}
const state = { report: null, watch: null, baseline: null, ctrl: null, watcher: null };

// ---------- static text & i18n ----------
$('disclaimerText').textContent = DISCLAIMER;
$('ver').textContent = APP.version;
initI18n();

// ---------- tabs (WAI-ARIA tabs pattern) ----------
const tabs = [...document.querySelectorAll('[role=tab]')];
let activeTabId = 'tab-overview';
let osUi = null;
function applyTabHeader(id) {
  const meta = tabMeta(id);
  if (meta) { $('pageTitle').textContent = meta[0]; $('pageSub').textContent = meta[1]; }
}
function selectTab(tEl) {
  activeTabId = tEl.id;
  for (const x of tabs) { const on = x === tEl; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $(x.getAttribute('aria-controls')).hidden = !on; }
  applyTabHeader(tEl.id);
  if(location.hash!=='#'+tEl.id) location.hash=tEl.id;
  $('pageTitle').tabIndex=-1;
  $('pageTitle').focus({preventScroll:true});
  if (tEl.id === 'tab-ready') renderReadiness();
  osUi?.onTabSelected(tEl.id);
}
function selectTabById(id) { const tEl = $(id); if (tEl) selectTab(tEl); }
tabs.forEach((tEl, i) => {
  tEl.addEventListener('click', () => selectTab(tEl));
  tEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); selectTab(tabs[(i + 1) % tabs.length]); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); selectTab(tabs[(i - 1 + tabs.length) % tabs.length]); }
  });
});
applyTabHeader(activeTabId);
onLangChange(() => {
  applyTabHeader(activeTabId);
  const n = NETWORKS[$('network')?.value];
  if (n) {
    const mock = !n.live;
    const badge = $('modeBadge');
    if (badge) badge.textContent = source() === 'local' ? t('badgeSandbox') : mock ? t('badgeMock') : t('badgeLiveReadOnly');
  }
});
osUi = initOsUi({ selectTabById });

// ---------- verify form ----------
for (const sel of [$('network'), $('wNetwork')]) for (const n of Object.values(NETWORKS)) sel.append(el('option', { value: n.key, text: `${n.name}${n.live ? ` (chain ${n.chainId})` : ''}` }));
for (const [k, s] of Object.entries(MOCK_SCENARIOS)) $('scenario').append(el('option', { value: k, text: s.title }));
LIVE_EXAMPLES.forEach((e, i) => $('example').append(el('option', { value: String(i), text: `${NETWORKS[e.network].name}: circuit #${e.circuitId} (${e.spec})` })));
for (const k of Object.keys(EXAMPLE_SPECS)) $('specPreset').append(el('option', { value: 'ex:' + k, text: `Example: ${EXAMPLE_SPECS[k].name}` }));
for (const k of Object.keys(BUILTINS)) $('specPreset').append(el('option', { value: 'b:' + k, text: `Builtin: ${k} (${BUILTINS[k].doc})` }));
$('specPreset').append(el('option', { value: 'custom', text: 'Custom (edit the JSON below)' }));

function setSpecText(obj) { $('specText').value = JSON.stringify(obj, null, 2); checkSpec(); }
function checkSpec() {
  const s = $('specStatus');
  try {
    const { spec, warnings } = normalizeSpec($('specText').value);
    s.className = 'hint';
    s.textContent = `Valid spec "${spec.name}": ${spec.inputs.length} inputs (${2 ** spec.inputs.length} combinations), ${spec.outputs.length} outputs.${warnings.length ? ' Warning: ' + warnings.join('; ') : ''}`;
    return { spec, warnings };
  } catch (e) { s.className = 'hint err'; s.textContent = 'Spec problem: ' + e.message; return null; }
}
$('specPreset').addEventListener('change', () => {
  const v = $('specPreset').value;
  if (v.startsWith('ex:')) setSpecText(EXAMPLE_SPECS[v.slice(3)]);
  else if (v.startsWith('b:')) setSpecText(exampleSpec(v.slice(2)));
});
$('specText').addEventListener('input', () => { $('specPreset').value = 'custom'; checkSpec(); });

function presetFor(specRef) {
  const key = Object.keys(EXAMPLE_SPECS).find((k) => k === specRef || EXAMPLE_SPECS[k].name === specRef || EXAMPLE_SPECS[k].definition?.id === specRef);
  $('specPreset').value = key ? 'ex:' + key : 'b:' + specRef;
  if (!$('specPreset').value) $('specPreset').value = 'custom';
  setSpecText(key ? EXAMPLE_SPECS[key] : exampleSpec(specRef));
}

const initialRpc = n => n.key === 'bsc' ? 'https://bsc-rpc.publicnode.com' : n.defaultRpc;
function applyNetwork() {
  const n = NETWORKS[$('network').value];
  const mock = !n.live;
  document.querySelectorAll('.live-only').forEach((x) => { x.hidden = mock || source() === 'local'; });
  document.querySelectorAll('.mock-only').forEach((x) => { x.hidden = !mock || source() === 'local'; });
  document.querySelectorAll('.chain-only').forEach((x) => { x.hidden = source() === 'local' || mock; });
  document.querySelectorAll('.local-only').forEach((x) => { x.hidden = source() !== 'local'; });
  $('network').disabled = source() === 'local';
  if (n.live) $('rpc').value = initialRpc(n);
  $('networkHint').textContent = n.live ? `${n.evidence} Addresses: ${n.addressSource}.` : 'MOCK: an in-memory fake node with fixture circuits and fake addresses. Nothing is read from any blockchain.';
  const badge = $('modeBadge');
  const label = source() === 'local' ? t('badgeSandbox') : mock ? t('badgeMock') : t('badgeLiveReadOnly');
  badge.textContent = label; badge.classList.toggle('mock', mock || source() === 'local');
  if (mock) applyScenario();
}
const source = () => document.querySelector('input[name=source]:checked').value;
function applyScenario() { const sc = MOCK_SCENARIOS[$('scenario').value]; presetFor(sc.spec); if (sc.spec === 'parity12') $('sampleOn').checked = false; }
function clearPreset() {
  $('example').value = '';
  $('exampleHint').textContent = '';
}
function loadExample(index) {
  const e = LIVE_EXAMPLES[index];
  if (!e) { clearPreset(); return; }
  document.querySelector('input[name=source][value=chain]').checked = true;
  $('network').value = e.network;
  applyNetwork();
  $('example').value = String(index);
  $('processor').value = e.processor;
  $('circuitId').value = String(e.circuitId);
  presetFor(e.spec);
  $('exampleHint').textContent = e.note;
}
$('network').addEventListener('change', () => {
  clearPreset();
  $('processor').value = $('circuitId').value = '';
  applyNetwork();
});
$('scenario').addEventListener('change', applyScenario);
document.querySelectorAll('input[name=source]').forEach((r) => r.addEventListener('change', () => {
  clearPreset();
  applyNetwork();
}));
$('example').addEventListener('change', () => loadExample($('example').value));
const bscIndex = LIVE_EXAMPLES.findIndex(e => e.network === 'bsc' && e.circuitId === 3151 && e.spec === 'POPCOUNT8');
$('load3151').onclick = () => {
  invalidateVerification();
  loadExample(bscIndex);
  $('maxInputs').value = String(VERIFY_LIMITS.defaultMaxInputs);
  $('sampleOn').checked = false;
  $('processor').focus();
};
loadExample(bscIndex);
$('reviewTarget').onclick = () => selectTab($('tab-verify'));

function clearIssue() {
  $('targetIssue').hidden = true;
  $('targetIssue').textContent = '';
  for (const id of ['processor','circuitId','rpc']) {
    $(id).removeAttribute('aria-invalid');
    $(id).removeAttribute('aria-describedby');
  }
}
function emit(type, detail) {
  window.dispatchEvent(new CustomEvent(type, { detail: structuredClone(detail) }));
}
function publicRpc(raw) {
  try {
    const rpc = new URL(validateRpcUrl(raw));
    return ['https:', 'http:'].includes(rpc.protocol) && !rpc.username && !rpc.password && !rpc.search && !rpc.hash && rpc.pathname === '/' && (raw === rpc.origin || raw === rpc.origin+'/');
  } catch { return false; }
}
// Reject a mismatched height, malformed header or changing hash before displaying a match.
function webSession(options) {
  const s = createSession(options);
  if (!s.network.live) return s;
  const { adapter, network } = s;
  const url = options.rpcUrl;
  const rpcSource = url === network.defaultRpc ? network.rpcSource
    : url === 'https://bsc-rpc.publicnode.com' ? 'PublicNode (BSC browser preset)' : 'User-selected endpoint';
  const block = async n => checkHeader(await adapter.block(n),n);
  return {
    ...s, network:{...network,rpcSource}, adapter:{...adapter,block},
    async confirmHeader(first) {
      const second = await block(first.number);
      if (second.hash !== first.hash || second.timestamp !== first.timestamp)
        throw Error('Block changed during the check. Result discarded.');
    }
  };
}
function preflight() {
  if (source() !== 'chain' || !NETWORKS[$('network').value].live) return true;
  const issue = (id, key) => {
    $(id).setAttribute('aria-invalid','true');
    $(id).setAttribute('aria-describedby','targetIssue');
    $('targetIssue').textContent = t(key);
    $('targetIssue').hidden = false;
    $(id).focus();
    $('targetIssue').scrollIntoView({ block: 'nearest' });
    return false;
  };
  try { checkedAddress($('processor').value); } catch { return issue('processor', 'vBadProcessor'); }
  try { parseUint($('circuitId').value, { min: 1 }); } catch { return issue('circuitId', 'vBadId'); }
  if (!publicRpc($('rpc').value.trim())) return issue('rpc','vBadRpc');
  return true;
}
function updateReadiness() {
  if (activeTabId === 'tab-ready') renderReadiness();
}
function invalidateVerification(message = t('vNoCurrent')) {
  state.ctrl?.abort();
  state.ctrl = null;
  state.report = null;
  $('wUseVerified').disabled = true;
  emit('tm-verification', null);
  setBusy(false);
  clearIssue();
  $('result').replaceChildren();
  $('result').hidden = true;
  $('resultEmpty').hidden = false;
  $('resultEmpty').textContent = message;
  if (state.baseline) resetWatch();
  updateReadiness();
}
function editVerification(e) {
  if (['processor','circuitId','specPreset','specText'].includes(e.target.id)) clearPreset();
  invalidateVerification();
}
for (const type of ['input','change']) $('verifyForm').addEventListener(type, editVerification);

// ---------- run verification ----------
$('verifyForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  invalidateVerification();
  if (!preflight()) return;
  const parsed = checkSpec();
  if (!parsed) { $('specText').focus(); return; }
  const ctrl = new AbortController(); state.ctrl = ctrl;
  setBusy(true);
  $('resultEmpty').textContent = t('vRunning');
  try {
    let result, scenario = null;
    if (source() === 'local') {
      const bytes = hexToBytes($('netlistHex').value.trim(), { maxBytes: 2 * 1024 * 1024 });
      result = await verifyNetlistLocally({ netlistBytes: bytes, nIn: Number($('localNin').value), nOut: Number($('localNout').value), spec: parsed.spec, specWarnings: parsed.warnings });
    } else {
      const net = NETWORKS[$('network').value];
      scenario = net.live ? null : $('scenario').value;
      const s = webSession({ network: net.key, rpcUrl: net.live ? $('rpc').value.trim() : undefined, scenario, signal: ctrl.signal });
      const sampleOn = $('sampleOn').checked;
      result = await verifyCircuit({
        adapter: s.adapter, network: s.network,
        processor: net.live ? $('processor').value.trim() : MOCK_PROCESSOR,
        circuitId: net.live ? $('circuitId').value.trim() : MOCK_SCENARIOS[scenario].circuitId,
        spec: parsed.spec, specWarnings: parsed.warnings,
        options: {
          maxInputs: Math.min(Number($('maxInputs').value) || VERIFY_LIMITS.defaultMaxInputs, VERIFY_LIMITS.hardMaxInputs),
          sample: sampleOn ? { count: Number($('sampleCount').value), seed: Number($('sampleSeed').value) } : null,
          signal: ctrl.signal, onProgress: p => { if (state.ctrl === ctrl) progress(p); },
        },
      });
      if (net.live && result.status === STATUS.VERIFIED) await s.confirmHeader(result.block);
    }
    if (state.ctrl !== ctrl) return;
    const pv = $('specPreset').value;
    const specRef = pv.startsWith('ex:') ? `examples/specs/${pv.slice(3)}.json` : pv.startsWith('b:') ? pv.slice(2) : null;
    const report = await buildReport(result, { scenario, specRef });
    if (state.ctrl !== ctrl) return;
    renderResult(report);
    state.report = report;
    if (report.mode === 'live' && report.result.status === STATUS.VERIFIED) {
      $('wUseVerified').disabled = false;
      emit('tm-verification',report);
    }
  } catch (e) {
    if (state.ctrl === ctrl) renderError(e);
  } finally {
    if (state.ctrl === ctrl) { setBusy(false); state.ctrl = null; updateReadiness(); }
  }
});
$('cancelBtn').addEventListener('click', () => invalidateVerification(t('vCancelled')));
function setBusy(b) { $('verifyBtn').disabled = b; $('cancelBtn').disabled = !b; $('progress').hidden = !b; if (!b) $('progressText').textContent = ''; }
function progress(p) {
  $('progressText').textContent = p.message;
  if (p.total) { $('progress').max = p.total; $('progress').value = p.done; } else $('progress').removeAttribute('value');
}

function kv(rows) {
  return el('table', {}, el('tbody', {}, rows.filter(Boolean).map(([k, v, mono]) => el('tr', {}, el('th', { scope: 'row', text: k }), el('td', { class: mono ? 'mono' : '', text: v ?? 'n/a' })))));
}
function renderError(e) {
  $('resultEmpty').hidden = true;
  const r = $('result'); r.hidden = false; r.replaceChildren(
    el('span', { class: 'status s-UNKNOWN', text: 'NOT RUN' }),
    el('p', { class: 'reason', text: `The check could not finish: ${e.message}` }),
  );
}
function renderResult(rep) {
  $('resultEmpty').hidden = true;
  const r = $('result'); r.hidden = false;
  const res = rep.result;
  const parts = [];
  if (rep.banner) parts.push(el('p', { class: 'mock-banner', role: 'alert', text: rep.banner }));
  parts.push(el('span', { class: `status s-${res.status}`, text: res.statusLabel }));
  if (res.mockOutcomeLabel) parts.push(' ', el('span', { class: `status s-${res.mockOutcome}`, text: `fixture outcome: ${res.mockOutcomeLabel}` }));
  if (res.localOutcome) parts.push(' ', el('span', { class: `status s-${res.localOutcome}`, text: `simulation outcome: ${STATUS_LABEL[res.localOutcome]}` }));
  parts.push(el('p', { class: 'reason', text: res.reason }));
  parts.push(el('p', { class: 'coverage', text: rep.method.coverage.description || 'Nothing was checked.' }));
  parts.push(el('div', { class: 'actions' },
    el('button', { type: 'button', class: 'secondary', id: 'copyJson', text: 'Copy JSON' }),
    el('button', { type: 'button', class: 'secondary', id: 'dlJson', text: 'Download JSON' }),
    el('button', { type: 'button', class: 'secondary', id: 'dlText', text: 'Download text' }),
    rep.subject?.processor && (res.status === STATUS.VERIFIED || (rep.mode === 'mock' && res.mockOutcome === STATUS.VERIFIED)) ? el('button', { type: 'button', class: 'secondary', id: 'useBaseline', text: t('wUseVerified') }) : null,
  ));
  if (rep.counterexamples.length) {
    parts.push(el('h3', { text: `Counterexamples (${rep.counterexamples.length} shown of ${rep.mismatchCount})` }));
    parts.push(el('div', { class: 'tablewrap' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Input' }), el('th', { scope: 'col', text: 'Expected (spec)' }), el('th', { scope: 'col', text: 'Actual' }))),
      el('tbody', {}, rep.counterexamples.map((c) => el('tr', {}, el('td', { class: 'mono', text: `${c.input}: ${c.inputBits}` }), el('td', { class: 'mono', text: c.expectedBits }), el('td', { class: 'mono', text: c.actualBits })))))));
  }
  if (rep.chain) parts.push(el('h3', { text: 'Chain and block' }), kv([
    ['Network', `${rep.chain.network} (expected chain ${rep.chain.expectedChainId}, node reported ${rep.chain.reportedChainId ?? 'n/a'})`],
    rep.chain.block && ['Pinned block', `${rep.chain.block.number} at ${rep.chain.block.time}`],
    ['RPC', rep.chain.rpc, true],
  ]));
  parts.push(el('h3', { text: 'Circuit' }), kv([
    rep.subject && ['Processor', rep.subject.processor, true],
    rep.subject && ['Circuit ID', String(rep.subject.circuitId)],
    rep.circuit && ['Dimensions', `${rep.circuit.nIn} in / ${rep.circuit.nOut} out / ${rep.circuit.nState} state / ${rep.circuit.gateCount} gates`],
    rep.circuit?.processorName && ['Processor name (unverified label)', rep.circuit.processorName],
    rep.netlist && ['Netlist SHA-256', `${rep.netlist.sha256} (${rep.netlist.bytes} bytes)`, true],
    rep.netlist?.decoded && ['Decoded', `${rep.netlist.decoded.nand} NAND, ${rep.netlist.decoded.latch} LATCH, ${rep.netlist.decoded.ref} REF`],
    ['Spec', `${rep.spec.name}, sha256 ${rep.spec.sha256}`, true],
  ]));
  if (rep.implementation) {
    const i = rep.implementation;
    parts.push(el('h3', { text: 'Implementation state' }), kv([
      ['Circuit implementation', `${i.circuitImplementation}${i.circuitImplementation === i.circuitImplementationListed ? ' (matches pinned list)' : ' (DIFFERS from pinned list)'}`, true],
      ['Processor code hash', `${i.processorCodeHash}${i.processorCodeHash === i.processorCodeHashListed ? ' (matches)' : ' (DIFFERS)'}`, true],
      ['Factory implementation', `${i.factoryImplementation}${i.factoryImplementation === i.factoryImplementationListed ? ' (matches)' : ' (DIFFERS)'}`, true],
      ['Factory sealed', i.factorySealed ? 'yes' : 'no · review upgrade authority'],
      ...(i.beaconOwner ? [['Beacon owner',i.beaconOwner,true]] : []),
    ]));
  }
  if (rep.checks.length) parts.push(el('h3', { text: 'Checks' }), el('ul', { class: 'list' }, rep.checks.map((c) => el('li', {}, el('span', { class: `pill ${({ pass: 'w-OK', fail: 'w-FAIL', warn: 'w-WARNING' })[c.status] ?? 'w-UNKNOWN'}`, text: c.status.toUpperCase() }), ' ', `${c.label}: ${c.detail}`))));
  if (rep.warnings.length) parts.push(el('h3', { text: 'Warnings' }), el('ul', { class: 'list' }, rep.warnings.map((w) => el('li', { text: w }))));
  if (rep.errors.length) parts.push(el('h3', { text: 'Errors' }), el('ul', { class: 'list' }, rep.errors.map((e) => el('li', { text: `${e.stage}: [${e.kind}] ${e.message}` }))));
  parts.push(el('p', { class: 'hint', text: `Report SHA-256 ${rep.reportSha256}. ${rep.notPublished}` }));
  r.replaceChildren(...parts);
  $('copyJson').onclick = async () => { try { await navigator.clipboard.writeText(reportJson(rep)); $('copyJson').textContent = 'Copied'; } catch { $('copyJson').textContent = 'Copy failed: use Download'; } };
  $('dlJson').onclick = () => download(`tapemind-report-${rep.reportSha256.slice(2, 14)}.json`, reportJson(rep), 'application/json');
  $('dlText').onclick = () => download(`tapemind-report-${rep.reportSha256.slice(2, 14)}.txt`, renderText(rep), 'text/plain');
  if ($('useBaseline')) $('useBaseline').onclick = () => useBaseline(rep);
  if (activeTabId === 'tab-verify') r.querySelector('.status').scrollIntoView({ block: 'nearest' });
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- watcher ----------
// Keep the interval preference only. Never persist endpoint, report or polling permission.
const intervalKey = 'tapemind.watch.interval';
let watchTimer = null, nextAt = 0, priorObservation = null;
function watchInterval(value) {
  return parseUint(value, { min: WATCH_LIMITS.minIntervalSec, max: WATCH_LIMITS.maxBackoffSec });
}
try { $('wInterval').value = String(watchInterval(localStorage.getItem(intervalKey))); } catch { /* default */ }
function clearObservation() {
  state.watch = null;
  emit('tm-observation', null);
  $('watchResult').replaceChildren();
  $('watchResult').hidden = true;
  $('watchEmpty').hidden = false;
  updateReadiness();
}
function stopWatch(message = '', retain = false) {
  clearTimeout(watchTimer);
  state.watcher?.ctrl?.abort();
  state.watcher = null;
  $('wOnce').disabled = $('wStart').disabled = $('wInterval').disabled = false;
  $('wStop').disabled = true;
  $('wState').textContent = message;
  if (!retain) clearObservation();
}
function resetWatch() {
  state.baseline = priorObservation = null;
  stopWatch();
  $('baselineInfo').textContent = t('vNoBase');
  $('wHistory').replaceChildren();
  $('wLog').hidden = true;
}
for (const id of ['wProcessor','wCircuit','wRpc','wNetwork']) {
  for (const type of ['input','change']) $(id).addEventListener(type, resetWatch);
}
function useBaseline(rep) {
  if (!rep || rep !== state.report || (rep.result.status !== STATUS.VERIFIED &&
      !(rep.mode === 'mock' && rep.result.mockOutcome === STATUS.VERIFIED))) return;
  resetWatch();
  state.baseline = { report: rep, netlistSha256: rep.netlist?.sha256, circuitInfo: rep.circuit, circuitImplementation: rep.implementation?.circuitImplementation, factoryImplementation: rep.implementation?.factoryImplementation, processorCodeHash: rep.implementation?.processorCodeHash };
  $('wNetwork').value = rep.chain.key; applyWatchNetwork();
  if (rep.mode === 'live') {
    $('wRpc').value = $('rpc').value;
    priorObservation = {blockNumber:rep.chain.block.number};
  }
  $('wProcessor').value = rep.subject.processor; $('wCircuit').value = String(rep.subject.circuitId);
  $('baselineInfo').textContent = t('wBound',{hash: rep.reportSha256.slice(0,18),block:rep.chain.block?.number ?? 'n/a'}) + ' · ' + rep.result.statusLabel;
  selectTab($('tab-watch'));
  $('wOnce').focus();
}
function applyWatchNetwork() {
  const n = NETWORKS[$('wNetwork').value];
  document.querySelector('.live-w').hidden = !n.live;
  $('wRpc').value = n.live ? initialRpc(n) : '';
  const e = LIVE_EXAMPLES.find(item => item.network === n.key);
  $('wProcessor').value = n.live ? (e?.processor ?? '') : MOCK_PROCESSOR;
  $('wCircuit').value = n.live ? String(e?.circuitId ?? '') : '1';
}
$('wNetwork').addEventListener('change', applyWatchNetwork);
$('wNetwork').value = 'bsc'; applyWatchNetwork(); resetWatch();
$('wOpenVerify').onclick = () => selectTab($('tab-verify'));
$('wUseVerified').onclick = () => useBaseline(state.report);
$('wReady').onclick = () => selectTab($('tab-ready'));
$('watchForm').onsubmit = e => e.preventDefault();

function renderWatch(r) {
  state.watch = r;
  emit('tm-observation', r.mode === 'live' && state.baseline?.report === state.report ? r : null);
  updateReadiness();
  $('watchEmpty').hidden = true;
  const box = $('watchResult'); box.hidden = false;
  const n = NETWORKS[r.network];
  const label = n.name + ' · #' + r.target.circuitId + ' · ' + t('wBlock') + ' ' + (r.observed.blockNumber ?? '—');
  const line = el('li', {class:'mono', text: r.at + ' · ' + label + ' · ' + r.overall});
  $('wLog').hidden = false;
  $('wHistory').prepend(line);
  if ($('wHistory').childElementCount > 20) $('wHistory').lastElementChild.remove();
  box.replaceChildren(
    r.mode === 'mock' ? el('p', { class: 'mock-banner', text: 'MOCK DATA: the watcher is reading the fake node.' }) : '',
    el('span', { class: 'status w-' + r.overall, text: r.overall }),
    el('p', { class: 'reason', text: label }),
    el('p', { class: 'hint', text: r.at }),
    el('div', { class: 'tablewrap' }, el('table', {}, el('tbody', {}, r.checks.map((c) => el('tr', {}, el('td', {}, el('span', { class: 'pill w-' + c.state, text: c.state.replace('_', ' ') })), el('th', { scope: 'row', text: c.label }), el('td', { class: 'mono', text: c.detail })))))),
  );
}
function startWatch(auto) {
  if (state.watcher || document.hidden) return;
  const net = NETWORKS[$('wNetwork').value];
  let processor, circuitId, seconds;
  function issue(id,key) { $('wState').textContent = t(key); $(id).focus(); }
  try { processor = checkedAddress($('wProcessor').value); } catch { return issue('wProcessor','vBadProcessor'); }
  try { circuitId = parseUint($('wCircuit').value,{min:1}); } catch { return issue('wCircuit','vBadId'); }
  const rpcUrl = net.live ? $('wRpc').value.trim() : undefined;
  if (net.live && !publicRpc(rpcUrl)) return issue('wRpc','vBadRpc');
  if (auto) {
    try { seconds = watchInterval($('wInterval').value); } catch { return issue('wInterval','wRange'); }
    try { localStorage.setItem(intervalKey, String(seconds)); } catch { /* no persistent storage */ }
  }
  const current = {auto,ctrl:null};
  state.watcher = current;
  $('wOnce').disabled = $('wStart').disabled = $('wInterval').disabled = true;
  $('wStop').disabled = false;
  current.tick = async () => {
    if (state.watcher !== current || current.ctrl || document.hidden) return;
    const ctrl = current.ctrl = new AbortController();
    clearObservation();
    $('wState').textContent = t('vRunning');
    try {
      const s = webSession({network:net.key,rpcUrl,signal:ctrl.signal,scenario:net.live?null:state.baseline?.report?.scenario});
      let header;
      const adapter = {...s.adapter, block: async n => (header = await s.adapter.block(n))};
      const result = await runWatchChecks({adapter,network:s.network,target:{processor,circuitId},baseline:state.baseline,previous:priorObservation});
      if (ctrl.signal.aborted || state.watcher !== current) return;
      if (net.live && header && ['OK','WARNING'].includes(result.overall)) {
        try {
          await s.confirmHeader(header);
          const anchor = state.baseline?.report?.chain.block;
          if (anchor && anchor.number !== header.number) await s.confirmHeader(anchor);
          if (anchor && anchor.number === header.number && anchor.hash !== header.hash)
            throw Error('Baseline block hash changed.');
          result.observed.blockHash = header.hash;
          result.checks.push({id:'block_hash',label:'Pinned block hash',state:'OK',detail:header.hash});
        } catch (e) {
          result.overall = 'UNKNOWN';
          result.rateLimited = e.kind === 'rate_limited';
          result.checks.push({id:'block_hash',label:'Pinned block hash',state:'UNKNOWN',detail:e.message});
        }
        if (ctrl.signal.aborted || state.watcher !== current) return;
        result.rpcStats = {...s.adapter.rpc.stats};
      }
      if (result.observed.blockNumber !== undefined && ['OK','WARNING'].includes(result.overall)) priorObservation = result.observed;
      renderWatch(result);
      if (!auto || result.rateLimited || !['OK','WARNING'].includes(result.overall)) {
        stopWatch(result.rateLimited ? t('wRate') : auto ? t('wFailed') : '',true);
        return;
      }
      $('wState').textContent = t('wNext',{seconds});
      nextAt = Date.now() + seconds * 1000;
      watchTimer = setTimeout(current.tick,seconds*1000);
    } catch {
      if (!ctrl.signal.aborted && state.watcher === current) stopWatch(t('wFailed'));
    } finally { if (current.ctrl === ctrl) current.ctrl = null; }
  };
  nextAt = 0;
  current.tick();
}
$('wOnce').onclick = () => startWatch(false);
$('wStart').onclick = () => startWatch(true);
$('wStop').onclick = () => stopWatch(t('wStopped'));
document.addEventListener('visibilitychange', () => {
  const current = state.watcher;
  if (!current) return;
  clearTimeout(watchTimer);
  if (document.hidden) {
    if (!current.auto) return stopWatch(t('wStopped'));
    current.ctrl?.abort();
    current.ctrl = null;
    clearObservation();
    $('wState').textContent = t('wPaused');
  } else {
    const gap = Math.max(0, nextAt-Date.now());
    $('wState').textContent = t('wNext',{ seconds: Math.ceil(gap/1000) });
    watchTimer = setTimeout(current.tick,gap);
  }
});
window.addEventListener('pagehide', () => {
  stopWatch(t('wStopped'));
  if(state.ctrl) invalidateVerification(t('vCancelled'));
});

// ---------- local candidate (src/candidate, loaded on demand; local only) ----------
$('candBtn').addEventListener('click', async () => {
  $('candBtn').disabled = true;
  $('candEmpty').hidden = true;
  const box = $('candResult'); box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: 'Compiling and checking all 256 inputs locally...' }));
  try {
    const mod = await import('../candidate/artifact.js');
    const art = await mod.buildCandidate(EXAMPLE_SPECS['spend-cap']);
    renderCandidate(art, mod);
  } catch (e) {
    // Fail closed: an error is never shown as a pass.
    box.replaceChildren(el('span', { class: 'status s-LOCAL_CHECK_FAILED', text: 'NOT RUN — NO PASS' }), el('p', { class: 'reason', text: `The local check could not run: ${e.message}` }));
  } finally { $('candBtn').disabled = false; }
});
function renderCandidate(a, mod) {
  const passed = a.check?.passed === true && a.check.status === 'LOCAL_CHECK_PASSED' && a.check.coverage?.checked === 256 && a.check.coverage?.total === 256 && Boolean(a.netlist);
  const parts = [
    el('p', { class: 'mock-banner', role: 'alert', text: `${a.stage}. ${a.notice}` }),
    el('span', { class: `status s-${passed ? 'LOCAL_CHECK_PASSED' : 'LOCAL_CHECK_FAILED'}`, text: passed ? a.check.badge : 'LOCAL CHECK FAILED — NO PASS' }),
    el('p', { class: 'reason', text: passed ? a.check.label : (a.check?.reasons ?? []).join(' ') }),
    el('p', { class: 'coverage', text: `Coverage: ${a.check?.coverage?.checked ?? 0}/${a.check?.coverage?.total ?? 256} input combinations. Witnesses: ${(a.check?.witnesses ?? []).join(', ')}.` }),
    el('h3', { text: 'Stage' }),
    el('ul', { class: 'list' }, a.lifecycle.map((st) => el('li', {}, el('span', { class: `pill ${st.reached ? 'r-advice' : 'r-not-checked'}`, text: st.reached ? 'REACHED (LOCAL)' : 'NOT REACHED' }), ' ', st.label))),
    el('h3', { text: 'Pins' }),
    kv([...a.pinMap.inputs.map((p) => [`Input pin ${p.pin} (${p.name})`, `${p.field} bit ${p.bit} (weight ${p.weight})`]), ['Output pin 0 (allow)', a.pinMap.outputs[0].meaning], ['Output padding', a.pinMap.outputPadding]]),
    el('h3', { text: 'Netlist and hashes' }),
    kv([
      ['Spec', `${a.spec.name}, sha256 ${a.spec.sha256}`, true],
      a.netlist && ['Netlist SHA-256', `${a.netlist.sha256} (${a.netlist.byteLength} bytes)`, true],
      a.netlist && ['Gates', `${a.netlist.gateCount} NAND, 0 LATCH, 0 REF (nIn 8, nOut 1, nState 0)`],
      a.netlist && ['Netlist hex', a.netlist.hex, true],
      ['Compiler', `${a.compiler.name} ${a.compiler.version}`],
      ['Artifact SHA-256', a.artifactSha256, true],
    ]),
    el('h3', { text: 'Candidates (all checked before selection)' }),
    el('ul', { class: 'list' }, a.selection.candidates.map((c) => el('li', { text: `${c.construction}: ${c.gateCount ?? '-'} gates, ${c.coverage}, ${c.status}${c.construction === a.selection.selected ? ' (selected)' : ''}` }))),
  ];
  if (!passed && a.check?.mismatches?.length) parts.push(el('h3', { text: 'Counterexamples' }), el('ul', { class: 'list' }, a.check.mismatches.slice(0, 20).map((m) => el('li', { class: 'mono', text: `amount=${m.amount} cap=${m.cap} expected ${m.expectedAllow} actual ${m.actualAllow} (${m.witness})` }))));
  parts.push(el('h3', { text: 'Limitations' }), el('ul', { class: 'list' }, a.policy.limitations.map((t) => el('li', { text: t }))));
  parts.push(el('p', { class: 'hint', text: `Release: promotion is ${a.guardian.promotion}. ${a.guardian.note}` }));
  parts.push(el('div', { class: 'actions' },
    el('button', { type: 'button', class: 'secondary', id: 'candJson', text: 'Download JSON' }),
    el('button', { type: 'button', class: 'secondary', id: 'candText', text: 'Download text' })));
  $('candResult').replaceChildren(...parts);
  $('candJson').onclick = () => download(`tapemind-local-candidate-${a.artifactSha256.slice(2, 14)}.json`, mod.candidateJson(a), 'application/json');
  $('candText').onclick = () => download(`tapemind-local-candidate-${a.artifactSha256.slice(2, 14)}.txt`, mod.renderCandidateText(a), 'text/plain');
}

// ---------- readiness ----------
function renderReadiness() {
  const watch = state.report?.mode === 'live' && state.baseline?.report === state.report ? state.watch : null;
  const c = readinessChecklist(state.report, watch);
  $('readiness').replaceChildren(
    el('strong', {text: document.documentElement.lang.startsWith('zh')?'独立验证器结果':document.documentElement.lang.startsWith('bn')?'আলাদা ভেরিফায়ারের ফলাফল':'Separate single-verifier result'}),
    el('p', { class: 'reason', text: state.ctrl ? t('vRunning') : c.summary }),
    ...(state.report?.implementation && state.report.implementation.factoryImplementation !== state.report.implementation.factoryImplementationListed ?
      [el('p', { class: 'hint err', text: t('vFactoryRisk') })] : []),
    el('div', { class: 'tablewrap' }, el('table', {}, el('tbody', {}, c.items.map((i) => el('tr', {}, el('td', {}, el('span', { class: `pill r-${i.state.replace(' ', '-')}`, text: i.state.toUpperCase() })), el('th', { scope: 'row', text: i.label }), el('td', { text: i.detail })))))),
    el('h3', { text: 'Blocking policy vs emergency stop' }), ...GUARDIAN_NOTE.map((t) => el('p', { text: t })),
    el('h3', { text: 'What verification does not prove' }), el('p', { text: FORMAL_LIMITS }),
  );
}

// ---------- limits & sources ----------
(function renderLimits() {
  const a = (href, text) => el('a', { href, rel: 'noopener noreferrer', target: '_blank', text: text ?? href });
  $('limits').replaceChildren(
    el('h2', { text: 'Limits, assumptions and sources' }),
    el('p', { text: DISCLAIMER }),
    el('h3', { text: 'Verified from primary sources' }),
    el('ul', { class: 'list' },
      el('li', {}, 'Netlist encoding, beat semantics, bit packing and the read-only functions circuitInfo / netlist / eval / step: ', a(SOURCES.TAP02, 'TAP-02 (Draft)'), '. Its authors confirmed them read-only against BNB Smart Chain only.'),
      el('li', {}, 'Contract addresses, chain IDs and the fact that the factory is not sealed and has no published independent audit: ', a(SOURCES.TAP10, 'TAP-10'), ' and TAP-02 Deployments.'),
      el('li', {}, 'Factory functions isCPU / isSealed / implementation: ', a(SOURCES.TAPKIT, 'TapeKit SPEC'), '.'),
      el('li', {}, 'Default RPC endpoints and their documented limits: ', a(SOURCES.BSC_RPC_DOCS, 'BNB Chain docs'), ', ', a(SOURCES.XLAYER_RPC_DOCS, 'X Layer docs'), '.'),
      el('li', { text: 'The local TAP-02 implementation passes every official TAP-02 test vector (valid, ill-formed and packing cases).' }),
    ),
    el('h3', { text: 'Assumptions and limits' }),
    el('ul', { class: 'list' },
      el('li', { text: 'X Layer: TAP-02 says its authors did not compare X Layer contracts with the text. Community projects report that the X Layer factory implementation has changed since TAP-10. TapeMind shows a warning whenever the deployed implementation differs from the pinned list.' }),
      el('li', { text: `Only combinational circuits (no LATCH state) are verified. Exhaustive checks are limited to ${VERIFY_LIMITS.defaultMaxInputs} inputs by default and ${VERIFY_LIMITS.hardMaxInputs} at most, to stay well inside public RPC limits.` }),
      el('li', { text: 'A result is valid for the pinned block only. The TapeOut factory is upgradeable, so code can change later; use the watcher.' }),
      el('li', { text: 'Public endpoints may refuse browser requests (CORS). If that happens, use the command-line tool, which makes the same read-only calls.' }),
      el('li', { text: 'Mock mode uses an in-memory fake node, fake addresses and fixture circuits. Mock results are always labelled MOCK DATA and can never show VERIFIED.' }),
      el('li', { text: 'Community projects (TruthTable, Gatewright, Bastion Warden, Fusebox, TapeGate Agent, ANNEAL) were read as prior art only. None is official, and nothing here relies on their claims except where marked as a community claim.' }),
    ),
  );
})();

// Direct links from the studio only select existing tabs.
function openStudioLink() {
  const tab = tabs.find(item => item.id === location.hash.slice(1));
  if (tab && activeTabId!==tab.id) selectTab(tab);
  if(!location.hash&&activeTabId!=='tab-overview')selectTab($('tab-overview'));
}
window.addEventListener('hashchange', openStudioLink);
openStudioLink();

window.dispatchEvent(new Event('tm-page-ready'));
