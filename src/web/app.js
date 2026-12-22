// TapeMind web UI. Everything runs in the browser; there is no backend and nothing is stored
// server-side. All on-chain strings are rendered with textContent, never as HTML.

import { NETWORKS, LIVE_EXAMPLES, SOURCES } from '../core/networks.js';
import { MOCK_SCENARIOS, MOCK_PROCESSOR } from '../core/mocknode.js';
import { EXAMPLE_SPECS, exampleSpec } from '../core/examples.js';
import { normalizeSpec, BUILTINS } from '../core/spec.js';
import { createSession } from '../core/session.js';
import { verifyCircuit, verifyNetlistLocally, APP, DISCLAIMER, STATUS_LABEL, VERIFY_LIMITS } from '../core/verify.js';
import { buildReport, renderText, reportJson } from '../core/report.js';
import { runWatchChecks, createWatcher, WATCH_LIMITS } from '../core/watcher.js';
import { readinessChecklist, GUARDIAN_NOTE, FORMAL_LIMITS } from '../core/readiness.js';
import { hexToBytes } from '../core/hex.js';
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
  tEl.focus();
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

function applyNetwork() {
  const n = NETWORKS[$('network').value];
  const mock = !n.live;
  document.querySelectorAll('.live-only').forEach((x) => { x.hidden = mock || source() === 'local'; });
  document.querySelectorAll('.mock-only').forEach((x) => { x.hidden = !mock || source() === 'local'; });
  document.querySelectorAll('.chain-only').forEach((x) => { x.hidden = source() === 'local' || mock; });
  document.querySelectorAll('.local-only').forEach((x) => { x.hidden = source() !== 'local'; });
  $('network').disabled = source() === 'local';
  if (n.live) $('rpc').value = n.defaultRpc;
  $('networkHint').textContent = n.live ? `${n.evidence} Addresses: ${n.addressSource}.` : 'MOCK: an in-memory fake node with fixture circuits and fake addresses. Nothing is read from any blockchain.';
  const badge = $('modeBadge');
  const label = source() === 'local' ? t('badgeSandbox') : mock ? t('badgeMock') : t('badgeLiveReadOnly');
  badge.textContent = label; badge.classList.toggle('mock', mock || source() === 'local');
  if (mock) applyScenario();
}
const source = () => document.querySelector('input[name=source]:checked').value;
function applyScenario() { const sc = MOCK_SCENARIOS[$('scenario').value]; presetFor(sc.spec); if (sc.spec === 'parity12') $('sampleOn').checked = false; }
$('network').addEventListener('change', applyNetwork);
$('scenario').addEventListener('change', applyScenario);
document.querySelectorAll('input[name=source]').forEach((r) => r.addEventListener('change', applyNetwork));
$('example').addEventListener('change', () => {
  const e = LIVE_EXAMPLES[Number($('example').value)];
  if (!e) { $('exampleHint').textContent = ''; return; }
  $('network').value = e.network; applyNetwork();
  $('processor').value = e.processor; $('circuitId').value = String(e.circuitId);
  presetFor(e.spec);
  $('exampleHint').textContent = e.note;
});
$('network').value = 'bsc';
applyNetwork();
presetFor('NAND2');

// ---------- run verification ----------
$('verifyForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const parsed = checkSpec();
  if (!parsed) { $('specText').focus(); return; }
  const ctrl = new AbortController(); state.ctrl = ctrl;
  setBusy(true);
  try {
    let result, scenario = null;
    if (source() === 'local') {
      const bytes = hexToBytes($('netlistHex').value.trim(), { maxBytes: 2 * 1024 * 1024 });
      result = await verifyNetlistLocally({ netlistBytes: bytes, nIn: Number($('localNin').value), nOut: Number($('localNout').value), spec: parsed.spec, specWarnings: parsed.warnings });
    } else {
      const net = NETWORKS[$('network').value];
      scenario = net.live ? null : $('scenario').value;
      const s = createSession({ network: net.key, rpcUrl: net.live ? $('rpc').value.trim() : undefined, scenario, signal: ctrl.signal });
      const sampleOn = $('sampleOn').checked;
      result = await verifyCircuit({
        adapter: s.adapter, network: s.network,
        processor: net.live ? $('processor').value.trim() : MOCK_PROCESSOR,
        circuitId: net.live ? $('circuitId').value.trim() : MOCK_SCENARIOS[scenario].circuitId,
        spec: parsed.spec, specWarnings: parsed.warnings,
        options: {
          maxInputs: Math.min(Number($('maxInputs').value) || VERIFY_LIMITS.defaultMaxInputs, VERIFY_LIMITS.hardMaxInputs),
          sample: sampleOn ? { count: Number($('sampleCount').value), seed: Number($('sampleSeed').value) } : null,
          signal: ctrl.signal, onProgress: progress,
        },
      });
    }
    const pv = $('specPreset').value;
    const specRef = pv.startsWith('ex:') ? `examples/specs/${pv.slice(3)}.json` : pv.startsWith('b:') ? pv.slice(2) : null;
    state.report = await buildReport(result, { scenario, specRef });
    renderResult(state.report);
  } catch (e) {
    renderError(e);
  } finally { setBusy(false); state.ctrl = null; }
});
$('cancelBtn').addEventListener('click', () => state.ctrl?.abort());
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
    el('p', { class: 'reason', text: `The check could not start: ${e.message}` }),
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
    rep.mode !== 'local' && rep.subject?.processor ? el('button', { type: 'button', class: 'secondary', id: 'useBaseline', text: 'Use as watch baseline' }) : null,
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
      ['Factory sealed', i.factorySealed ? 'yes' : 'no: code can still be upgraded'],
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
  r.querySelector('.status').scrollIntoView({ block: 'nearest' });
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- watcher ----------
function useBaseline(rep) {
  state.baseline = { report: rep, netlistSha256: rep.netlist?.sha256, circuitInfo: rep.circuit, circuitImplementation: rep.implementation?.circuitImplementation, factoryImplementation: rep.implementation?.factoryImplementation, processorCodeHash: rep.implementation?.processorCodeHash };
  $('wNetwork').value = rep.chain.key; applyWatchNetwork();
  if (rep.mode === 'live') $('wRpc').value = $('rpc').value;
  $('wProcessor').value = rep.subject.processor; $('wCircuit').value = String(rep.subject.circuitId);
  $('baselineInfo').textContent = `Baseline: report ${rep.reportSha256.slice(0, 18)}… at block ${rep.chain.block?.number ?? 'n/a'} (${rep.result.statusLabel}).`;
  selectTab($('tab-watch'));
}
function applyWatchNetwork() { const n = NETWORKS[$('wNetwork').value]; document.querySelector('.live-w').hidden = !n.live; if (n.live && !$('wRpc').value) $('wRpc').value = n.defaultRpc; if (!n.live) { $('wProcessor').value = MOCK_PROCESSOR; if (!$('wCircuit').value) $('wCircuit').value = '1'; } }
$('wNetwork').addEventListener('change', () => { $('wRpc').value = ''; applyWatchNetwork(); });
$('wNetwork').value = 'bsc'; applyWatchNetwork();

function watchRunOnce(previous) {
  const net = NETWORKS[$('wNetwork').value];
  const s = createSession({ network: net.key, rpcUrl: net.live ? $('wRpc').value.trim() : undefined, scenario: net.live ? null : (state.baseline?.report?.scenario ?? null) });
  return runWatchChecks({ adapter: s.adapter, network: s.network, target: { processor: $('wProcessor').value.trim(), circuitId: $('wCircuit').value.trim() }, baseline: state.baseline, previous });
}
function renderWatch(r) {
  state.watch = r;
  $('watchEmpty').hidden = true;
  const box = $('watchResult'); box.hidden = false;
  box.replaceChildren(
    r.mode === 'mock' ? el('p', { class: 'mock-banner', text: 'MOCK DATA: the watcher is reading the fake node.' }) : '',
    el('span', { class: `status w-${r.overall}`, text: `Overall: ${r.overall}` }),
    el('p', { class: 'hint', text: `Checked at ${r.at}${r.nextDelaySec ? `; next check in ${r.nextDelaySec}s` : ''}.` }),
    el('div', { class: 'tablewrap' }, el('table', {}, el('tbody', {}, r.checks.map((c) => el('tr', {}, el('td', {}, el('span', { class: `pill w-${c.state}`, text: c.state.replace('_', ' ') })), el('th', { scope: 'row', text: c.label }), el('td', { class: 'mono', text: c.detail })))))),
  );
}
$('wOnce').addEventListener('click', async () => { $('wOnce').disabled = true; try { renderWatch(await watchRunOnce(state.watch?.observed ?? null)); } catch (e) { $('wState').textContent = e.message; } finally { $('wOnce').disabled = false; } });
$('wStart').addEventListener('click', () => {
  const w = createWatcher({ runOnce: watchRunOnce, intervalSec: Number($('wInterval').value) || WATCH_LIMITS.defaultIntervalSec, onResult: renderWatch,
    onState: (s) => { $('wState').textContent = `Watcher ${s.state}${s.reason ? ': ' + s.reason : ''}`; $('wStart').disabled = s.state === 'running'; $('wStop').disabled = s.state !== 'running'; } });
  state.watcher = w; $('wInterval').value = String(w.intervalSec); w.start();
});
$('wStop').addEventListener('click', () => state.watcher?.stop());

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
  const c = readinessChecklist(state.report, state.watch);
  $('readiness').replaceChildren(
    el('p', { class: 'reason', text: c.summary }),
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
  if (tab) selectTab(tab);
}
window.addEventListener('hashchange', openStudioLink);
openStudioLink();
