// TapeMind OS web UI module (Overview, Workflow, 73 Role Units, Gate 2 Arena, Qualification & Products).
// Talks only to local read-only / ephemeral sandbox GET endpoints under /api/os/.
// All values are rendered via textContent / createElement, never innerHTML.

import { t, getLang, onLangChange } from './i18n.js';

const PRESET_GOALS = {
  zh: '仅在支付金额不超过上限时允许支付',
  en: 'Allow a payment only when the amount is at most the cap',
  bn: 'পেমেন্ট পরিমাণ সীমার কম বা সমান হলে অনুমতি দাও',
};

const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids.flat()) {
    if (k !== null && k !== undefined && k !== false) {
      n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }
  return n;
}

function svgEl(tag, attrs = {}, ...kids) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) n.setAttribute(k, String(v));
  }
  for (const k of kids.flat()) {
    if (k !== null && k !== undefined && k !== false) {
      n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }
  return n;
}

function kv(rows) {
  return el('table', {}, el('tbody', {}, rows.filter(Boolean).map(([k, v, mono]) =>
    el('tr', {}, el('th', { scope: 'row', text: k }), el('td', { class: mono ? 'mono' : '', text: v ?? 'n/a' })),
  )));
}

function downloadJson(name, obj) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchJson(url) {
  if (import.meta.env?.PUBLIC_DEMO && url.startsWith('/api/os/')) {
    throw Error('Private sandbox. Run the local workbench to use this feature.');
  }
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

function gatePillClass(status) {
  if (['LIVE_READ_ONLY', 'SHADOW_READ_ONLY', 'PUBLIC_REVIEW'].includes(status)) return 'tag-sandbox';
  if (status === 'COMPLETE_SCOPED') return 'tag-ok';
  if (status === 'PROTOTYPE' || status === 'SANDBOX_ONLY' || status === 'PROPOSAL_ONLY') return 'tag-sandbox';
  if (status === 'NOT_COMPLETE') return 'tag-warn';
  return 'tag-unk';
}

function gateStatusLabel(status) {
  const map = t('gateStatus');
  return (map && typeof map === 'object' ? map[status] : null) ?? status;
}

const osState = {
  overviewLoaded: false,
  overviewData: null,
  rolesLoaded: false,
  roles: [],
  selectedRoleKey: null,
  demoData: null,
  g3Data: null,
  g4Data: null,
  g5Data: null,
  pgData: null,
  arenaData: null,
  wfData: null,
  qualData: null,
  prodData: null,
};

function setupLink(){
  const [label,action]=({
    zh:['仅限本地工作台','查看设置步骤'],
    bn:['শুধু স্থানীয় ওয়ার্কবেঞ্চে','সেটআপের ধাপ দেখুন']
  })[getLang()]??['Local workbench only','Setup steps'];
  return el('span',{class:'workbench-setup-link'},label,' · ',el('a',{
    href:'/workbench/local-workbench-setup.txt',
    text:action,target:'_blank',rel:'noopener noreferrer'
  }));
}

export function initOsUi({ selectTabById }) {
  // A block match is a historical observation. It never grants release authority.
  let report, watch;
  function showSession() {
    const node = $('sessionCheck');
    if (!node) return;
    node.textContent = report ? [
      report.chain.network + ' · #' + report.subject.circuitId,
      t('lastCheck') + ' ' + report.chain.block.number,
      report.chain.block.time,
      watch ? 'G1 · ' + watch.overall : '',
    ].filter(Boolean).join(' · ') : '';
  }
  window.addEventListener('tm-verification', ({detail}) => {
    report = detail?.mode === 'live' && detail.result?.status === 'VERIFIED_AGAINST_SPEC' ? detail : null;
    watch = null;
    showSession();
  });
  window.addEventListener('tm-observation', ({detail}) => {
    watch = report && detail?.mode === 'live' && detail.network === report.chain.key &&
      detail.target?.processor === report.subject.processor &&
      String(detail.target?.circuitId) === String(report.subject.circuitId) ? detail : null;
    showSession();
  });
  onLangChange(showSession);
  for (const id of ['g3Verify', 'g4Verify']) $(id)?.addEventListener('click', () => selectTabById('tab-verify'));
  $('jumpWatch')?.addEventListener('click', () => selectTabById('tab-watch'));
  $('jumpGate4')?.addEventListener('click', () => selectTabById('tab-gate4'));
  // Quick-jump buttons on Overview
  $('jumpDemo')?.addEventListener('click', () => selectTabById('tab-demo'));
  $('jumpGate3')?.addEventListener('click', () => selectTabById('tab-gate3'));
  $('jumpWorkflow')?.addEventListener('click', () => selectTabById('tab-workflow'));
  $('jumpRoles')?.addEventListener('click', () => selectTabById('tab-roles'));
  $('jumpArena')?.addEventListener('click', () => selectTabById('tab-arena'));
  $('jumpVerify')?.addEventListener('click', () => selectTabById('tab-verify'));

  if(import.meta.env?.PUBLIC_DEMO){
    for(const id of ['demo','wf','g3','g4','g5','qual','prod']){
      const button=$(id+'RunBtn');
      if(!button)continue;
      // Also block implicit form submission via Enter.
      button.form?.addEventListener('submit',event=>{
        event.preventDefault();
        event.stopImmediatePropagation();
      },true);
      button.replaceWith(setupLink());
    }
    onLangChange(()=>document.querySelectorAll('.workbench-setup-link').forEach(n=>n.replaceWith(setupLink())));
  }

  // Workflow & Demo goal presets & submit
  const syncGoalField = (id, lang) => {
    const goalEl = $(id);
    if (!goalEl) return;
    const cur = goalEl.value.trim();
    if (!cur || Object.values(PRESET_GOALS).includes(cur)) {
      goalEl.value = PRESET_GOALS[lang] ?? PRESET_GOALS.en;
    }
  };
  syncGoalField('wfGoal', getLang());
  syncGoalField('demoGoal', getLang());

  $('demoPresetZh')?.addEventListener('click', () => { $('demoGoal').value = PRESET_GOALS.zh; });
  $('demoPresetEn')?.addEventListener('click', () => { $('demoGoal').value = PRESET_GOALS.en; });
  $('demoPresetBn')?.addEventListener('click', () => { $('demoGoal').value = PRESET_GOALS.bn; });
  $('demoForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runAllGatesDemoUi();
  });

  const syncG3Resume = () => {
    const stopEl = $('g3Stop');
    const resumeEl = $('g3Resume');
    if (!stopEl || !resumeEl) return;
    resumeEl.disabled = !stopEl.checked;
    if (!stopEl.checked) resumeEl.checked = false;
  };
  syncG3Resume();
  $('g3Stop')?.addEventListener('change', syncG3Resume);
  $('g3Form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runGate3DemoUi();
  });
  $('g4Form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runGate4DemoUi();
  });
  $('g5Form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runGate5DemoUi();
  });

  $('wfPresetZh')?.addEventListener('click', () => { $('wfGoal').value = PRESET_GOALS.zh; });
  $('wfPresetEn')?.addEventListener('click', () => { $('wfGoal').value = PRESET_GOALS.en; });
  $('wfPresetBn')?.addEventListener('click', () => { $('wfGoal').value = PRESET_GOALS.bn; });
  $('wfForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runOsWorkflow();
  });

  // 20-NAND Spend-Cap Playground
  $('pgEvalBtn')?.addEventListener('click', () => evalSpendCapUi());
  $('pgPresetAllow')?.addEventListener('click', () => { $('pgAmount').value = '5'; $('pgCap').value = '10'; evalSpendCapUi(); });
  $('pgPresetDeny')?.addEventListener('click', () => { $('pgAmount').value = '12'; $('pgCap').value = '10'; evalSpendCapUi(); });
  $('pgPresetOod')?.addEventListener('click', () => { $('pgAmount').value = '16'; $('pgCap').value = '10'; evalSpendCapUi(); });

  // Roles filters
  const label=(en,zh,bn)=>getLang()==='bn'?bn:getLang()==='zh'?zh:en;
  function filter(id,title,choices){
    const select=document.createElement('select');
    select.id=id;select.setAttribute('aria-label',title);
    for(const [key,name] of choices)select.add(new Option(name,key));
    select.onchange=renderRolesTable;
    $('roleSearch').parentNode.append(select);
  }
  filter('roleSort',label('Sort','排序','সাজান'),[['id','ID'],['name',label('Name','名称','নাম')],['priority',label('Priority','优先级','অগ্রাধিকার')]]);
  filter('roleStatus',label('Session','本次会话','এই সেশন'),[['',label('All runs','全部','সব')],['new',label('Not run','未运行','চালানো হয়নি')],['ok',label('Succeeded','成功','সফল')],['blocked',label('Refused or error','拒绝或错误','প্রত্যাখ্যাত বা ত্রুটি')]]);

  $('roleSearch')?.addEventListener('input', renderRolesTable);
  $('roleModeFilter')?.addEventListener('change', renderRolesTable);
  $('roleGateFilter')?.addEventListener('change', renderRolesTable);

  // Arena button
  $('arenaRunBtn')?.addEventListener('click', runGate2Arena);

  // Qualification & products
  $('qualForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await runQualification();
  });
  $('prodRunBtn')?.addEventListener('click', runLocalProducts);

  onLangChange((lang) => {
    syncGoalField('wfGoal', lang);
    syncGoalField('demoGoal', lang);
    if (osState.overviewData) renderOverview(osState.overviewData);
    if (osState.rolesLoaded) {
      renderRolesTable();
      const sel = osState.roles.find((r) => r.key === osState.selectedRoleKey);
      if (sel) selectRole(sel);
    }
    if (osState.demoData) renderAllGatesDemo(osState.demoData);
    if (osState.g3Data) renderGate3Demo(osState.g3Data);
    if (osState.g4Data) renderGate4Demo(osState.g4Data);
    if (osState.g5Data) renderGate5Demo(osState.g5Data);
    if (osState.pgData) renderSpendCapResult(osState.pgData);
    if (osState.arenaData) renderArenaReport(osState.arenaData);
    if (osState.wfData) renderWorkflowResult(osState.wfData);
    if (osState.qualData) renderQualificationResult(osState.qualData);
    if (osState.prodData) renderLocalProductsResult(osState.prodData);
  });

  // Load overview immediately on boot
  loadOverview();

  return {
    onTabSelected(tabId) {
      if (tabId === 'tab-overview' && !osState.overviewLoaded) loadOverview();
      if (tabId === 'tab-roles' && !osState.rolesLoaded) loadRoles();
    },
  };
}

// ---------- Overview ----------
function renderOverview(data) {
  if ($('statRoles')) $('statRoles').textContent = String(data.counts.roles);
  if (data.publicDemo) {
    for (const id of ['overviewGates','overviewRuns','overviewOpen','overviewNotBuilt']) {
      $(id).textContent = 'Private sandbox · Local workbench only';
    }
    return;
  }
  if ($('statTests')) $('statTests').textContent = `${data.counts.testsPassing} / ${data.counts.testsTotal}`;

  $('overviewGates').replaceChildren(
    el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('thGate') }),
        el('th', { scope: 'col', text: t('thComponent') }),
        el('th', { scope: 'col', text: t('thStatus') }),
        el('th', { scope: 'col', text: t('thScope') }),
      )),
      el('tbody', {}, data.gates.map((g) => el('tr', {},
        el('td', { class: 'mono', text: g.gate }),
        el('td', { text: g.name }),
        el('td', {}, el('span', { class: `pill ${gatePillClass(g.status)}`, text: gateStatusLabel(g.status) })),
        el('td', { text: g.detail }),
      ))),
    ),
  );

  $('overviewRuns').replaceChildren(
    el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('thEnv') }),
        el('th', { scope: 'col', text: t('thResult') }),
        el('th', { scope: 'col', text: t('thChecks') }),
      )),
      el('tbody', {}, data.verificationRuns.map((r) => el('tr', {},
        el('td', { text: r.platform }),
        el('td', {}, el('span', { class: r.result.includes('passed') ? 'pill tag-ok' : 'pill tag-unk', text: r.result })),
        el('td', { class: 'mono', text: r.checks }),
      ))),
    ),
  );

  const records = new Map([['factory-mismatch', '/docs/FACTORY_RECHECK.md'], ['date-discrepancy', '/docs/CLOCK_REVIEW.md']]);
  $('overviewOpen').replaceChildren(
    ...data.openItems.map((item) => el('div', { class: 'open-item' },
      el('div', { class: 'open-item-title' },
        el('span', { class: 'pill tag-warn', text: item.severity === 'UNRESOLVED' ? t('severityUnresolved') : item.severity }), ' ', item.title,
      ),
      el('div', { class: 'open-item-detail', text: item.detail }),
      records.has(item.id) && el('a', { href: records.get(item.id), target: '_blank', rel: 'noopener noreferrer', text: t('viewRecord') }),
    )),
  );

  const nbMap = t('notBuiltStatus');
  $('overviewNotBuilt').replaceChildren(
    el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('thCapability') }),
        el('th', { scope: 'col', text: t('thState') }),
        el('th', { scope: 'col', text: t('thNote') }),
      )),
      el('tbody', {}, data.notBuilt.map((n) => el('tr', {},
        el('td', { text: n.item }),
        el('td', {}, el('span', { class: 'pill tag-unk', text: (nbMap && nbMap[n.status]) || n.status })),
        el('td', { text: n.note }),
      ))),
    ),
  );
}

async function loadOverview() {
  try {
    const data = await fetchJson('/api/os/overview');
    osState.overviewLoaded = true;
    osState.overviewData = data;
    renderOverview(data);
  } catch (e) {
    $('overviewGates').replaceChildren(el('p', { class: 'hint err', text: `${t('overviewErr')}${e.message}` }));
  }
}

// ---------- OS Workflow ----------
function renderWorkflowResult(wf) {
  const box = $('wfResult');
  if (!box) return;
  const statusClass = wf.status === 'ELIGIBLE_LIVE_ACTION_DISABLED'
    ? 'tag-sandbox'
    : wf.status.startsWith('WAITING') || wf.status === 'NEEDS_CLARIFICATION'
      ? 'tag-warn'
      : 'tag-bad';

  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: wf.statement }),
    el('span', { class: `status ${statusClass}`, text: wf.status }),
    el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'secondary', id: 'wfDlJson', text: t('wfDlJson') }),
    ),
  ];

  if (wf.translation) {
    parts.push(el('h3', { text: t('wfSecTranslation') }), kv([
      [t('wfDetectedLang'), wf.translation.detectedLanguage ?? wf.translation.language ?? 'n/a'],
      [t('wfPolicyHash'), wf.policyHash ?? t('none'), true],
      [t('wfNote'), wf.translation.note ?? wf.translation.disclaimer ?? t('wfDraftApprovalNote')],
    ]));
  }

  const questions = wf.questions?.length ? wf.questions : (wf.translation?.clarifyingQuestions ?? []);
  if (questions.length) {
    parts.push(el('h3', { text: t('wfSecQuestions') }), el('ul', { class: 'list' }, questions.map((q) => el('li', { text: q }))));
  }

  if (wf.stages?.length) {
    parts.push(
      el('h3', { text: t('wfSecStages', { n: wf.stages.length }) }),
      el('ol', { class: 'stage-list' }, wf.stages.map((s) => {
        let detail = '';
        if (s.passed !== undefined) detail = `passed ${s.passed}, failed ${s.failed}, advisory pick: ${s.advisoryPick ?? 'none'}`;
        else if (s.decision) detail = `decision: ${s.decision}`;
        else if (s.diagnosed) detail = `diagnosed ${s.diagnosed.length}, repairs proposed: ${s.repairsProposed}`;
        else if (s.statusView) detail = s.statusView.map((st) => `${st.id}: ${st.state}`).join(', ');
        else if (s.note) detail = s.note;
        return el('li', { class: 'stage-item' },
          el('div', {},
            el('div', { class: 'stage-name', text: s.stage }),
            detail ? el('div', { class: 'stage-meta', text: detail }) : null,
          ),
          el('span', { class: 'pill tag-unk', text: s.by ?? 'sandbox' }),
        );
      })),
    );
  }

  if (wf.guardian || wf.verification || wf.watch) {
    parts.push(el('h3', { text: t('wfSecVerify') }), kv([
      wf.verification && [t('wfVerifierOutcome'), `${wf.verification.outcome} (${wf.verification.coverage?.checked ?? 0}/${wf.verification.coverage?.total ?? 0})`],
      wf.verification && [t('wfNetlistHash'), wf.verification.netlistSha256, true],
      wf.watch && [t('wfWatcherOverall'), wf.watch.overall],
      wf.guardian && [t('wfGuardianDecision'), wf.guardian.decision],
      wf.guardian?.failed?.length ? [t('wfGuardianBlockers'), wf.guardian.failed.map((f) => (typeof f === 'string' ? f : (f.detail ? `${f.id}: ${f.detail}` : String(f.id ?? f)))).join(', ')] : null,
      wf.evidence && [t('wfEvidenceChain'), t('wfEvidenceFmt', { n: wf.evidence.entries, ok: wf.evidence.chain?.ok ? t('yes') : t('no') })],
      wf.evidence && [t('wfEvidenceHead'), wf.evidence.head, true],
      [t('wfHash'), wf.workflowHash, true],
    ]));
  }

  const learning = wf.learning ?? wf.learningProposal;
  if (learning) {
    parts.push(el('h3', { text: t('wfEvolverTitle') }),
      el('pre', { class: 'code-block', text: JSON.stringify(learning, null, 2) }));
  }

  box.replaceChildren(...parts);
  $('wfDlJson').onclick = () => downloadJson(`tapemind-os-workflow-${String(wf.workflowHash || 'run').slice(0, 12)}.json`, wf);
}

async function runOsWorkflow() {
  const btn = $('wfRunBtn');
  btn.disabled = true;
  $('wfEmpty').hidden = true;
  const box = $('wfResult');
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('wfRunning') }));

  try {
    const approvals = [];
    if ($('wfAppPolicy').checked) approvals.push('policy');
    if ($('wfAppRelease').checked) approvals.push('release');
    if ($('wfAppPromote').checked) approvals.push('promotion');

    const params = new URLSearchParams({
      goal: $('wfGoal').value.trim(),
      operator: $('wfOperator').value.trim(),
      approve: approvals.join(','),
      maxVariants: $('wfMaxVariants').value.trim() || '12',
      watchProcessor: $('wfWatchProc').value,
      injectFault: $('wfFault').value,
    });

    const wf = await fetchJson(`/api/os/workflow?${params.toString()}`);
    osState.wfData = wf;
    renderWorkflowResult(wf);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: t('wfError') }), el('p', { class: 'reason', text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

// ---------- 73 Role Units ----------
const runsByRole=new Map();
async function loadRoles() {
  try {
    const data = await fetchJson('/api/os/roles');
    osState.roles = data.roles;
    osState.rolesLoaded = true;
    renderRolesTable();
    if (osState.roles.length && !osState.selectedRoleKey) {
      const requested = new URLSearchParams(location.search).get('role');
      selectRole(osState.roles.find(r=>r.key===requested)??osState.roles[0]);
    }
  } catch (e) {
    $('roleCountHint').textContent = `${t('roleLoadErr')}${e.message}`;
  }
}

function renderRolesTable() {
  const q = ($('roleSearch')?.value || '').trim().toLowerCase();
  const mode = $('roleModeFilter')?.value || '';
  const gate = $('roleGateFilter')?.value || '';

  const filtered = osState.roles.filter((r) => {
    const wanted=$('roleStatus')?.value;
    if(wanted&&(runsByRole.get(r.key)?.[0].status??'new')!==wanted)return false;
    if (mode && r.mode !== mode) return false;
    if (gate && String(r.gate.home) !== gate) return false;
    if (q) {
      const hay = `${r.id} ${r.key} ${r.name} ${r.purpose}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const by=$('roleSort')?.value;
  if(by==='name'||by==='priority')filtered.sort((a,b)=>a[by].localeCompare(b[by]));
  $('roleCountHint').textContent = t('roleCountHint', { shown: filtered.length, total: osState.roles.length });
  const tbody = $('rolesTableBody');
  tbody.replaceChildren(...filtered.map((r) => {
    const tr = el('tr', {
      class: 'role-row',
      tabindex: '0',
      'aria-selected': r.key === osState.selectedRoleKey ? 'true' : 'false',
    },
      el('td', { class: 'num mono', text: String(r.id) }),
      el('td', {}, el('div', { text: r.name }), el('div', { class: 'mono', text: r.key })),
      el('td', {}, el('span', { class: `pill ${r.mode === 'deterministic' ? 'tag-ok' : r.mode === 'human-controlled' ? 'tag-warn' : 'tag-sandbox'}`, text: r.mode })),
      el('td', { class: 'mono', text: String(r.gate.home) }),
      el('td', { class: 'mono', text: r.priority }),
    );
    tr.addEventListener('click', () => selectRole(r));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRole(r); } });
    return tr;
  }));
}

function selectRole(role) {
  osState.selectedRoleKey = role.key;
  renderRolesTable();
  $('roleInspectorEmpty').hidden = true;
  const box = $('roleInspector');
  box.hidden = false;

  if (import.meta.env?.PUBLIC_DEMO || role.publicDemo) {
    box.replaceChildren(el('h3',{text:role.name}),el('p',{text:role.purpose}),setupLink());
    return;
  }
  const isHuman = role.mode === 'human-controlled';
  const humanInput = isHuman
    ? el('input', { id: 'roleHumanInput', value: 'Local Operator', autocomplete: 'off', placeholder: t('roleHumanPlaceholder') })
    : null;
  const runOutput = el('div', { id: 'roleRunOut', class: 'mt-16' });
  const history=el('pre',{class:'code-block'});
  const showHistory=()=>{
    history.textContent=(runsByRole.get(role.key)??[]).map(x=>x.at+' · '+x.status).join('\n');
    history.hidden=!history.textContent;
  };
  showHistory();
  const record=status=>{
    runsByRole.set(role.key,[{at:new Date().toISOString(),status},...(runsByRole.get(role.key)??[])].slice(0,10));
    showHistory();renderRolesTable();
  };
  const runBtn = el('button', { type: 'button', class: 'primary', text: t('roleRunBtn', { key: role.key }) });
  runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    runOutput.replaceChildren(el('p', { class: 'hint', text: t('roleRunning') }));
    try {
      const qs = new URLSearchParams({ key: role.key });
      if (isHuman) {
        const who = humanInput.value.trim();
        if (who) qs.set('human', who);
      }
      const res = await fetchJson(`/api/os/role?${qs.toString()}`);
      record(res.ok?'ok':'blocked');
      runOutput.replaceChildren(
        el('div', { class: 'mb-10' },
          el('span', { class: `pill ${res.ok ? 'tag-ok' : 'tag-warn'}`, text: res.ok ? t('roleRunOk') : t('roleRunRefused', { code: res.error?.code ?? 'ERROR' }) }),
          ' ',
          el('span', { class: 'mono', text: t('roleEvidenceFmt', { n: res.evidence.entries, ok: res.evidence.chainOk ? t('yes') : t('no') }) }),
        ),
        el('pre', { class: 'code-block', text: JSON.stringify(res.ok ? res.output : res.error, null, 2) }),
      );
    } catch (e) {
      record('blocked');
      runOutput.replaceChildren(el('p', { class: 'hint err', text: e.message }));
    } finally {
      runBtn.disabled = false;
    }
  });

  box.replaceChildren(
    el('h3', { text: `${role.id}. ${role.name} (${role.unitId})` }),
    el('p', { class: 'reason', text: role.purpose }),
    kv([
      [t('roleFieldMode'), role.mode],
      [t('roleFieldPriority'), role.priority],
      [t('roleFieldGate'), `${role.gate.home}${role.gate.cross?.length ? ` (cross: ${role.gate.cross.join(', ')})` : ''}`],
      [t('roleFieldSource'), role.sourceStatus],
      [t('roleFieldCaps'), (role.permissions?.can ?? []).join(', ') || t('none'), true],
      [t('roleFieldRestrict'), (role.restrictions ?? []).join(', ') || t('none')],
      [t('roleFieldDeps'), (role.dependsOn ?? []).join(', ') || t('none'), true],
      role.enableCondition && [t('roleFieldEnable'), role.enableCondition],
      role.liveModel?.length ? [t('roleFieldLive'), role.liveModel.join(', '), true] : null,
    ]),
    isHuman ? el('div', { class: 'row mt-16' },
      el('label', { for: 'roleHumanInput', text: t('roleHumanLabel') }),
      humanInput,
    ) : '',
    el('div', { class: 'actions' }, runBtn),
    runOutput,history,
  );
}

// ---------- Gate 2 Arena + Pareto SVG ----------
function isCandidateParetoOptimal(c, comparison) {
  if (typeof c.paretoOptimal === 'boolean') return c.paretoOptimal;
  const row = (comparison?.candidates ?? []).find((x) => x.id === c.id);
  if (row && typeof row.paretoOptimal === 'boolean') return row.paretoOptimal;
  return Array.isArray(comparison?.paretoFront) && comparison.paretoFront.includes(c.id);
}

function buildParetoSvg(candidates, comparison) {
  const W = 520;
  const H = 220;
  const pad = { top: 20, right: 24, bottom: 40, left: 54 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const pts = candidates.filter((c) => c.metrics && Number.isFinite(c.metrics.nandCount) && Number.isFinite(c.metrics.logicDepth));
  const maxX = Math.max(35, ...pts.map((p) => p.metrics.nandCount + 4));
  const maxY = Math.max(14, ...pts.map((p) => p.metrics.logicDepth + 2));

  const sx = (v) => pad.left + (v / maxX) * plotW;
  const sy = (v) => pad.top + plotH - (v / maxY) * plotH;

  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Pareto scatter chart of NAND count versus NAND logic depth' });

  // Gridlines
  for (let i = 0; i <= 4; i++) {
    const yVal = Math.round((maxY / 4) * i);
    const yPos = sy(yVal);
    svg.append(svgEl('line', { x1: pad.left, y1: yPos, x2: W - pad.right, y2: yPos, stroke: '#e2e8f0', 'stroke-width': 1 }));
    svg.append(svgEl('text', { x: pad.left - 8, y: yPos + 4, 'text-anchor': 'end', fill: '#64748b', 'font-size': 11, 'font-family': 'monospace' }, String(yVal)));
  }
  for (let i = 0; i <= 4; i++) {
    const xVal = Math.round((maxX / 4) * i);
    const xPos = sx(xVal);
    svg.append(svgEl('line', { x1: xPos, y1: pad.top, x2: xPos, y2: pad.top + plotH, stroke: '#e2e8f0', 'stroke-width': 1 }));
    svg.append(svgEl('text', { x: xPos, y: pad.top + plotH + 16, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 11, 'font-family': 'monospace' }, String(xVal)));
  }

  // Axes
  svg.append(svgEl('line', { x1: pad.left, y1: pad.top, x2: pad.left, y2: pad.top + plotH, stroke: '#94a3b8', 'stroke-width': 1.25 }));
  svg.append(svgEl('line', { x1: pad.left, y1: pad.top + plotH, x2: W - pad.right, y2: pad.top + plotH, stroke: '#94a3b8', 'stroke-width': 1.25 }));

  // Axis labels
  svg.append(svgEl('text', { x: pad.left + plotW / 2, y: H - 6, 'text-anchor': 'middle', fill: '#475569', 'font-size': 12 }, t('arenaSvgX')));
  svg.append(svgEl('text', { x: 14, y: pad.top + plotH / 2, 'text-anchor': 'middle', fill: '#475569', 'font-size': 12, transform: `rotate(-90 14 ${pad.top + plotH / 2})` }, t('arenaSvgY')));

  // Points
  for (const c of pts) {
    const cx = sx(c.metrics.nandCount);
    const cy = sy(c.metrics.logicDepth);
    const isBest = isCandidateParetoOptimal(c, comparison);
    const placeLeft = cx > pad.left + plotW * 0.5;
    svg.append(svgEl('circle', {
      cx, cy, r: isBest ? 7 : 5.5,
      fill: isBest ? '#1b49c9' : '#64748b',
      stroke: '#ffffff',
      'stroke-width': 2,
    }));
    svg.append(svgEl('text', {
      x: placeLeft ? cx - 10 : cx + 10,
      y: cy + 4,
      'text-anchor': placeLeft ? 'end' : 'start',
      fill: isBest ? '#1b49c9' : '#334155',
      'font-size': 12,
      'font-weight': isBest ? 600 : 400,
    }, `${c.id} (${c.metrics.nandCount} NAND, depth ${c.metrics.logicDepth})`));
  }

  return svg;
}

function renderArenaReport(rep) {
  const box = $('arenaResult');
  if (!box) return;
  const ok = rep.status === 'ARENA_COMPARISON_COMPLETE';
  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: `${rep.stage}. ${rep.statusLabel}` }),
    el('span', { class: `status ${ok ? 'tag-sandbox' : 'tag-bad'}`, text: rep.comparison?.outcome ?? rep.status }),
    el('p', { class: 'reason', text: rep.comparison?.note ?? rep.comparison?.summary ?? '' }),
    el('div', { class: 'chart-wrap' }, buildParetoSvg(rep.candidates ?? [], rep.comparison)),
    el('div', { class: 'tablewrap' }, el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('arenaThCandidate') }),
        el('th', { scope: 'col', text: t('arenaThCheck') }),
        el('th', { scope: 'col', class: 'num', text: t('arenaThNand') }),
        el('th', { scope: 'col', class: 'num', text: t('arenaThDepth') }),
        el('th', { scope: 'col', class: 'num', text: t('arenaThBytes') }),
        el('th', { scope: 'col', text: t('arenaThPareto') }),
      )),
      el('tbody', {}, (rep.candidates ?? []).map((c) => {
        const opt = isCandidateParetoOptimal(c, rep.comparison);
        return el('tr', {},
          el('td', { class: 'mono', text: c.id }),
          el('td', {}, el('span', { class: `pill ${c.passed ? 'tag-ok' : 'tag-bad'}`, text: c.passed ? t('arenaPass256') : t('arenaFailed') })),
          el('td', { class: 'num mono', text: c.metrics ? String(c.metrics.nandCount) : '-' }),
          el('td', { class: 'num mono', text: c.metrics ? String(c.metrics.logicDepth) : '-' }),
          el('td', { class: 'num mono', text: c.metrics ? String(c.metrics.netlistBytes) : '-' }),
          el('td', {}, el('span', { class: `pill ${opt ? 'tag-sandbox' : 'tag-unk'}`, text: opt ? t('arenaOptimal') : t('arenaDominated') })),
        );
      })),
    )),
    el('p', { class: 'hint mono', text: `Report SHA-256: ${rep.reportSha256}` }),
    el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'secondary', id: 'arenaDlJson', text: t('arenaDlJson') }),
    ),
  ];
  box.replaceChildren(...parts);
  $('arenaDlJson').onclick = () => downloadJson(`tapemind-arena-${String(rep.reportSha256).slice(2, 14)}.json`, rep);
}

async function runGate2Arena() {
  const btn = $('arenaRunBtn');
  btn.disabled = true;
  $('arenaEmpty').hidden = true;
  const box = $('arenaResult');
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('arenaRunning') }));

  try {
    const rep = import.meta.env?.PUBLIC_DEMO
      ? await (await import('./public-sandbox.js')).publicArena()
      : await fetchJson('/api/os/arena');
    osState.arenaData = rep;
    renderArenaReport(rep);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: t('arenaError') }), el('p', { class: 'reason', text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

// ---------- Qualification ----------
function renderQualificationResult(r) {
  const box = $('qualResult');
  if (!box) return;
  const passed = r.verdict === 'QUALIFIED_IN_SIMULATION';
  box.replaceChildren(
    el('p', { class: 'mock-banner', role: 'note', text: r.disclaimer }),
    el('span', { class: `status ${passed ? 'tag-sandbox' : 'tag-bad'}`, text: r.verdict }),
    el('h3', { text: t('qualTally') }),
    kv([
      [t('qualDecisionsRun'), String(r.tally.decisions), true],
      [t('qualAllowed'), String(r.tally.allowed), true],
      [t('qualDenied'), String(r.tally.denied), true],
      [t('qualOod'), `${r.tally.outOfDomainRejected} (allowed: ${r.tally.outOfDomainAllowed})`, true],
      [t('qualBudget'), `${r.tally.budgetRejected} (overruns: ${r.tally.budgetOverrun})`, true],
      [t('qualMismatch'), String(r.tally.mismatches), true],
      [t('qualLiveActions'), String(r.tally.liveActionsPerformed), true],
      [t('qualHash'), r.resultHash, true],
    ]),
    el('h3', { text: t('qualCriteria') }),
    el('ul', { class: 'list' }, (r.criteria ?? []).map((c) => el('li', {},
      el('span', { class: `pill ${c.ok ? 'tag-ok' : 'tag-bad'}`, text: c.ok ? 'OK' : 'FAIL' }),
      ' ',
      c.detail,
    ))),
  );
}

async function runQualification() {
  const btn = $('qualRunBtn');
  btn.disabled = true;
  const box = $('qualResult');
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('qualRunning') }));

  try {
    const params = new URLSearchParams({
      decisions: $('qDecisions').value.trim() || '250',
      seed: $('qSeed').value.trim() || '1',
      perTxCap: $('qPerTx').value.trim() || '12',
      dailyCap: $('qDaily').value.trim() || '400',
    });
    const r = await fetchJson(`/api/os/qualify?${params.toString()}`);
    osState.qualData = r;
    renderQualificationResult(r);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

// ---------- Local Products ----------
function renderLocalProductsResult(data) {
  const box = $('prodResult');
  if (!box) return;
  const rw = data.relayWatch;
  const tt = data.tapeTrust;
  const sh = data.selfHeal;

  box.replaceChildren(
    el('h3', { text: t('prodRwTitle') }),
    el('div', { class: 'tablewrap' }, el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('prodThRelay') }),
        el('th', { scope: 'col', text: t('prodThAllow') }),
        el('th', { scope: 'col', text: t('prodThHealth') }),
        el('th', { scope: 'col', text: t('prodThReasons') }),
      )),
      el('tbody', {}, (rw.relays ?? []).map((r) => el('tr', {},
        el('td', { class: 'mono', text: r.relay }),
        el('td', { text: r.allowListed ? t('yes') : t('no') }),
        el('td', {}, el('span', { class: `pill ${r.health === 'HEALTHY' ? 'tag-ok' : r.health === 'BLOCKED' ? 'tag-bad' : 'tag-warn'}`, text: r.health })),
        el('td', { class: 'mono', text: r.reasons?.join(', ') || t('none') }),
      ))),
    )),
    el('h3', { text: t('prodTtTitle') }),
    kv([
      [t('prodTtBand'), tt.band],
      [t('prodTtScore'), `${tt.score} / 100`, true],
      [t('prodTtAttest'), tt.attestation?.note ?? 'Local unsigned summary'],
      [t('prodTtHash'), tt.summaryHash, true],
    ]),
    el('h3', { text: t('prodShTitle') }),
    el('p', { class: 'hint', text: sh.note }),
    sh.proposals?.length
      ? el('ul', { class: 'list' }, sh.proposals.map((p) => el('li', { text: `${p.type}: ${p.from ?? p.target ?? ''} ${p.to ? `to ${p.to}` : ''} (automatic: ${p.automatic ? t('yes') : t('no')})` })))
      : el('p', { class: 'empty', text: t('prodShNone') }),
  );
}

async function runLocalProducts() {
  const btn = $('prodRunBtn');
  btn.disabled = true;
  $('prodEmpty').hidden = true;
  const box = $('prodResult');
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('prodRunning') }));

  try {
    const data = await fetchJson('/api/os/products');
    osState.prodData = data;
    renderLocalProductsResult(data);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

// ---------- All-Gates Interactive Sandbox Demo ----------
function demoCardPillClass(g) {
  if (g.demoStatus === 'COMPLETE_SCOPED') return 'tag-ok';
  if (
    g.status === 'BLOCKED_BY_EMERGENCY_STOP'
    || g.status === 'EMERGENCY_STOP_ACTIVE'
    || g.status === 'REJECTED_FAIL_CLOSED'
    || g.status === 'HALTED_BY_EMERGENCY_STOP'
    || g.status === 'BLOCKED_BY_GUARDIAN'
    || g.status === 'BLOCKED_UPSTREAM_UNVERIFIED'
  ) return 'tag-bad';
  if (g.status === 'VETOED_BY_HUMAN' || g.status === 'BLOCKED' || g.status === 'NEEDS_CLARIFICATION') return 'tag-warn';
  return 'tag-sandbox';
}

function renderGateDemoCard(g) {
  const rows = [];
  if (g.gate === 'Gate 0-1') {
    rows.push([t('wfDetectedLang'), g.detectedLanguage ?? 'n/a']);
    rows.push([t('wfPolicyHash'), g.policyHash ? `${g.policyHash.slice(0, 18)}…` : t('none'), true]);
    rows.push([t('wfVerifierOutcome'), g.coverage ? `${g.status} (${g.coverage.checked}/${g.coverage.total})` : g.status]);
    rows.push([t('wfWatcherOverall'), g.watchOverall ?? 'n/a']);
    if (g.circuitDoctorRan) rows.push(['Circuit Doctor', 'Triggered & repaired']);
    if (g.clarifyingQuestions?.length) rows.push([t('wfSecQuestions'), g.clarifyingQuestions.join(' ')]);
  } else if (g.gate === 'Gate 2') {
    rows.push([t('demoComparison'), g.comparisonOutcome ?? 'n/a']);
    for (const c of g.candidates ?? []) {
      rows.push([c.id, `${c.nandCount} NAND, depth ${c.logicDepth}${c.paretoOptimal ? ` (${t('arenaOptimal')})` : ''}`, true]);
    }
    rows.push(['Report SHA-256', g.reportSha256 ? `${g.reportSha256.slice(0, 18)}…` : 'n/a', true]);
  } else if (g.gate === 'Gate 3') {
    rows.push([t('demoFailClosed'), g.failClosedWithoutApproval ? t('yes') : t('no')]);
    rows.push([t('wfGuardianDecision'), g.approvedDecision ?? 'n/a']);
    if (g.guardianBlockers?.length) rows.push([t('wfGuardianBlockers'), g.guardianBlockers.join(', ')]);
    rows.push([t('demoStopState'), g.emergencyStopState ?? 'STANDBY']);
    rows.push(['Audit SHA-256', g.auditBundleSha256 ? `${g.auditBundleSha256.slice(0, 18)}…` : 'n/a', true]);
  } else if (g.gate === 'Gate 4') {
    if (g.emergencyStopEnforced) {
      rows.push([t('demoStopEnforced'), `${g.error?.code}: ${g.error?.message}`]);
    } else if (g.status === 'BLOCKED_BY_GUARDIAN' || g.status === 'BLOCKED_UPSTREAM_UNVERIFIED') {
      rows.push([t('demoBlockedReason'), g.reason ?? g.status]);
      rows.push([t('demoSimBal'), `treasury=${g.simLedgerBalances?.['sim:treasury'] ?? 0}, vendor=${g.simLedgerBalances?.['sim:vendor'] ?? 0} SIM`, true]);
    } else {
      rows.push([t('demoShadowCmp'), `${g.shadow?.agree ?? 0}/${g.shadow?.compared ?? 0} agree (actions: ${g.shadow?.actionsTaken ?? 0})`, true]);
      rows.push([t('demoCanaryRes'), g.canaryExecution?.status ?? 'n/a', true]);
      rows.push([t('demoLiveAttempt'), `${g.liveAttempt?.status ?? 'DISABLED'} (executed: ${g.liveAttempt?.executed ? t('yes') : t('no')})`]);
      rows.push([t('demoSimBal'), `treasury=${g.simLedgerBalances?.['sim:treasury'] ?? 0}, vendor=${g.simLedgerBalances?.['sim:vendor'] ?? 0} SIM`, true]);
    }
  } else if (g.gate === 'Gate 5') {
    rows.push(['Evolver', g.evolver ? `${g.evolver.finding} (searched: ${g.evolver.searched}, trusted: ${g.evolver.trusted ? t('yes') : t('no')})` : 'n/a']);
    if (g.rsiHeldOut) rows.push(['RSI', `${g.rsiHeldOut.recommendation ?? 'n/a'} (selfApproved: ${g.rsiHeldOut.selfApproved ? t('yes') : t('no')})`]);
    if (g.rsiProtectedRefusal) rows.push([t('demoProtected'), `${g.rsiProtectedRefusal.target}: ${g.rsiProtectedRefusal.refused ? 'REFUSED' : 'ALLOWED'}`]);
  } else if (g.gate === 'Later') {
    rows.push(['Agent DAO', `${g.dao?.outcome ?? 'n/a'} (execute: ${g.dao?.executeAttempt?.status ?? 'DISABLED'})`]);
    rows.push(['Agent Economy', `rewards=${g.economy?.settlement?.rewards ?? 0}, conserved=${g.economy?.conserved ? t('yes') : t('no')}, payout=${g.economy?.payoutAttempt?.status ?? 'DISABLED'}`]);
    rows.push(['Reputation', `${g.reputation?.scoredRoles ?? 0} roles scored, ${g.reputation?.restrictionProposals ?? 0} restriction proposals`]);
  }

  return el('div', { class: 'gate-card' },
    el('div', { class: 'gate-card-head' },
      el('div', { class: 'gate-card-title', text: `${g.gate} · ${g.name}` }),
      el('span', { class: `pill ${demoCardPillClass(g)}`, text: g.status }),
    ),
    kv(rows),
  );
}

function renderAllGatesDemo(res) {
  const box = $('demoResult');
  if (!box) return;
  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: res.honestScopeNote }),
    el('div', { class: 'actions mb-10' },
      el('span', { class: 'pill tag-sandbox', text: `liveActions: ${res.liveActions}` }),
      el('span', { class: `pill ${res.evidence?.chainOk ? 'tag-ok' : 'tag-bad'}`, text: t('wfEvidenceFmt', { n: res.evidence?.entries ?? 0, ok: res.evidence?.chainOk ? t('yes') : t('no') }) }),
      el('button', { type: 'button', class: 'secondary', id: 'demoDlJson', text: t('demoDlJson') }),
    ),
    el('div', { class: 'gate-demo-grid' }, (res.gates ?? []).map(renderGateDemoCard)),
    el('p', { class: 'hint mono mt-10', text: `Demo SHA-256: ${res.demoHash} · Evidence head: ${res.evidence?.head}` }),
  ];
  box.replaceChildren(...parts);
  $('demoDlJson').onclick = () => downloadJson(`tapemind-all-gates-demo-${String(res.demoHash || 'run').slice(2, 14)}.json`, res);
}

async function runAllGatesDemoUi() {
  const btn = $('demoRunBtn');
  btn.disabled = true;
  $('demoEmpty').hidden = true;
  const box = $('demoResult');
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('demoRunning') }));

  try {
    const params = new URLSearchParams({
      goal: $('demoGoal').value.trim(),
      operator: $('demoOperator').value.trim() || 'Local Operator',
      payAmount: $('demoPayAmount').value.trim() || '6',
      watchProcessor: $('demoWatchProc').value,
      triggerStop: $('demoTriggerStop').checked ? '1' : '0',
      daoVeto: $('demoDaoVeto').checked ? '1' : '0',
      injectFault: $('demoInjectFault').checked ? '1' : '0',
    });
    const res = await fetchJson(`/api/os/gate-demo?${params.toString()}`);
    osState.demoData = res;
    renderAllGatesDemo(res);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

// ---------- 20-NAND Spend-Cap Circuit Playground ----------
function renderSpendCapResult(r) {
  const box = $('pgResult');
  if (!box) return;
  if (r.domainGuard !== 'PASSED') {
    box.replaceChildren(
      el('div', { class: 'mb-10' },
        el('span', { class: 'pill tag-bad', text: r.domainGuard }),
        ' ',
        el('span', { class: 'pill tag-unk', text: 'allow = 0 (DENY)' }),
      ),
      el('p', { class: 'hint', text: (r.problems ?? []).join('; ') }),
    );
    return;
  }
  box.replaceChildren(
    el('div', { class: 'mb-10' },
      el('span', { class: `pill ${r.nandAllow === 1 ? 'tag-ok' : 'tag-warn'}`, text: r.nandAllow === 1 ? 'allow = 1 (ALLOW)' : 'allow = 0 (DENY)' }),
      ' ',
      el('span', { class: `pill ${r.agree ? 'tag-ok' : 'tag-bad'}`, text: r.agree ? t('pgAgree') : t('pgDisagree') }),
    ),
    kv([
      [t('pgInputs'), `amount=${r.amount}, cap=${r.cap} (${r.amount} <= ${r.cap} is ${r.amount <= r.cap})`, true],
      [t('pgPacked'), `${r.packedInput} (0b${r.packedBinary}, LSB-first)`, true],
      [t('pgCircuit'), `${r.gateCount} NAND, TAP-02 output=${r.nandAllow}, reference=${r.referenceAllow}`, true],
    ]),
  );
}

async function evalSpendCapUi() {
  const box = $('pgResult');
  if (!box) return;
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('pgRunning') }));
  try {
    const params = new URLSearchParams({
      amount: $('pgAmount')?.value.trim() ?? '',
      cap: $('pgCap')?.value.trim() ?? '',
    });
    const r = import.meta.env?.PUBLIC_DEMO
      ? (await import('./public-sandbox.js')).publicSpendCap(params.get('amount'),params.get('cap'))
      : await fetchJson(`/api/os/eval-spend-cap?${params.toString()}`);
    osState.pgData = r;
    renderSpendCapResult(r);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'ERROR' }), el('p', { class: 'reason', text: e.message }));
  }
}

// ---------- Gate 3 Demo: Local Guardian & Human Console ----------
function renderGate3Demo(d) {
  const box = $('g3Result');
  if (!box) return;
  const tagClass = d.overallStatus === 'ELIGIBLE_LIVE_ACTION_DISABLED'
    ? 'tag-ok'
    : d.overallStatus === 'BLOCKED_BY_EMERGENCY_STOP'
      ? 'tag-bad'
      : 'tag-warn';

  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: d.statement }),
    el('div', { class: 'actions mb-10' },
      el('span', { class: `status ${tagClass}`, text: d.overallStatus }),
      el('button', { type: 'button', class: 'secondary', id: 'g3DlJson', text: t('g3DlJson') }),
    ),
    el('h3', { text: t('g3SecBaseline') }),
    kv([
      [t('demoFailClosed'), `${d.baselineProof.failClosedWithoutApproval ? t('yes') : t('no')} (${d.baselineProof.decision}; blockers: ${(d.baselineProof.failed ?? []).join(', ') || t('none')})`, true],
      [t('g3ApprovalUsed'), d.humanConsole.approvalIssued ? `${d.humanConsole.approvalMode} (${d.humanConsole.approvalIssued.by}, ${d.humanConsole.approvalIssued.scope})` : `${d.humanConsole.approvalMode} (${t('none')})`, true],
      [t('g3VetoState'), d.humanConsole.vetoApplied ? t('yes') : t('no')],
      [t('demoStopState'), d.humanConsole.emergencyStop.active ? 'ACTIVE (STOPPED)' : d.humanConsole.emergencyStop.resumed ? 'RESUMED_BY_HUMAN' : 'STANDBY', true],
      [t('demoLiveAttempt'), `${d.guardian.releaseAction?.status ?? 'DISABLED'} (performed: ${d.guardian.releaseAction?.performed ? t('yes') : t('no')})`, true],
    ]),
  ];

  if (d.guardian.checks?.length) {
    parts.push(
      el('h3', { text: t('g3SecChecks', { n: d.guardian.checks.length }) }),
      el('div', { class: 'tablewrap' }, el('table', {},
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col', text: t('g3ThCheck') }),
          el('th', { scope: 'col', text: t('thStatus') }),
          el('th', { scope: 'col', text: t('g3ThDetail') }),
        )),
        el('tbody', {}, d.guardian.checks.map((c) => el('tr', {},
          el('td', { class: 'mono', text: c.id }),
          el('td', {}, el('span', { class: `pill ${c.ok ? 'tag-ok' : 'tag-bad'}`, text: c.ok ? 'PASS' : 'BLOCKED' })),
          el('td', { text: c.detail }),
        ))),
      )),
    );
  } else if (d.humanConsole.emergencyStop.enforced) {
    parts.push(
      el('h3', { text: t('demoStopEnforced') }),
      el('p', { class: 'reason', text: `${d.humanConsole.emergencyStop.error?.code}: ${d.humanConsole.emergencyStop.error?.message}` }),
    );
  }

  parts.push(
    el('h3', { text: t('g3SecGov') }),
    kv([
      ['Super (Role 16)', d.governance.superConflictFree === null ? 'SKIPPED_DURING_STOP' : `conflict-free: ${d.governance.superConflictFree ? t('yes') : t('no')} (${d.governance.superConflicts.length} conflicts)`, true],
      ['King (Role 17)', d.governance.kingRefusedBypass === null ? 'SKIPPED_DURING_STOP' : `bypass refused: ${d.governance.kingRefusedBypass ? t('yes') : t('no')}`, true],
      ['Audit Trail (Role 07)', `local bundle ${String(d.governance.auditBundleSha256 || '').slice(0, 18)}… (published: ${d.governance.auditPublished ? t('yes') : t('no')})`, true],
      ['Doctor (Role 58)', `health=${d.governance.doctorHealth} (${d.governance.doctorFindings.length} findings)`, true],
      [t('wfEvidenceChain'), t('wfEvidenceFmt', { n: d.evidence.entries, ok: d.evidence.chainOk ? t('yes') : t('no') })],
      ['Demo SHA-256', d.demoHash, true],
    ]),
  );

  box.replaceChildren(...parts);
  $('g3DlJson').onclick = () => downloadJson(`tapemind-gate3-demo-${String(d.demoHash || 'run').slice(2, 14)}.json`, d);
}

async function runGate3DemoUi() {
  const btn = $('g3RunBtn');
  if (btn) btn.disabled = true;
  if ($('g3Empty')) $('g3Empty').hidden = true;
  const box = $('g3Result');
  if (!box) return;
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('g3Running') }));
  try {
    const params = new URLSearchParams({
      operator: $('g3Operator')?.value.trim() ?? '',
      action: $('g3Action')?.value || 'release',
      approvalMode: $('g3ApprovalMode')?.value || 'valid',
      watchProcessor: $('g3WatchProc')?.value || 'sim:processor-1',
      applyVeto: $('g3Veto')?.checked ? '1' : '0',
      triggerStop: $('g3Stop')?.checked ? '1' : '0',
      resumeAfterStop: $('g3Resume')?.checked ? '1' : '0',
    });
    const d = await fetchJson(`/api/os/gate3-demo?${params.toString()}`);
    osState.g3Data = d;
    renderGate3Demo(d);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'GATE 3 ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------- Gate 4 Demo ----------
function renderGate4Demo(d) {
  const box = $('g4Result');
  if (!box) return;
  const tagClass = d.overallStatus === 'SIMULATED_CANARY_RECORDED'
    ? 'tag-ok'
    : d.overallStatus === 'PARTIAL_BUDGET_CAPPED'
      ? 'tag-sandbox'
      : 'tag-warn';

  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: d.statement }),
    el('div', { class: 'actions mb-10' },
      el('span', { class: `status ${tagClass}`, text: d.overallStatus }),
      el('button', { type: 'button', class: 'secondary', id: 'g4DlJson', text: t('g4DlJson') }),
    ),
    el('h3', { text: t('g4SecPre') }),
    kv([
      ['Oracle (Role 24)', `${d.oracle.pair}: quorum=${d.oracle.quorumMet ? t('yes') : t('no')}, ok=${d.oracle.ok ? t('yes') : t('no')}`],
      ['Shadow (Role 27)', `compared ${d.shadow.compared}, agree ${d.shadow.agree}, OOD rejected ${d.shadow.rejectedOutOfDomain}, actions ${d.shadow.actionsTaken}`, true],
      d.shadowExecution && ['Executor shadow', d.shadowExecution.status ?? 'WOULD_EXECUTE_IN_SHADOW', true],
      d.emergencyStop?.engaged && [t('demoStopEnforced'), `${d.emergencyStop.enforced ? t('yes') : t('no')} (${d.emergencyStop.error?.code ?? 'STOPPED'})`, true],
    ]),
  ];

  if (d.canaryRuns?.length) {
    parts.push(
      el('h3', { text: t('g4SecCanary', { n: d.canaryRuns.length }) }),
      el('div', { class: 'tablewrap' }, el('table', {},
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col', class: 'num', text: t('g4ThAttempt') }),
          el('th', { scope: 'col', text: t('g4ThPerformed') }),
          el('th', { scope: 'col', text: t('g4ThStatus') }),
          el('th', { scope: 'col', class: 'num', text: t('g4ThVendorBal') }),
        )),
        el('tbody', {}, d.canaryRuns.map((r) => el('tr', {},
          el('td', { class: 'num mono', text: `#${r.attempt}` }),
          el('td', {}, el('span', { class: `pill ${r.performed ? 'tag-ok' : 'tag-warn'}`, text: r.performed ? t('yes') : t('no') })),
          el('td', { class: 'mono', text: r.status }),
          el('td', { class: 'num mono', text: String(r.balancesAfter?.['sim:vendor'] ?? 0) }),
        ))),
      )),
    );
  }

  parts.push(
    el('h3', { text: t('g4SecGuards') }),
    kv([
      [t('demoLiveAttempt'), `${d.liveAttempt?.status ?? 'DISABLED'} (executed: ${d.liveAttempt?.executed ? t('yes') : t('no')})`, true],
      [t('demoSimBal'), `treasury=${d.simLedgerBalances?.['sim:treasury'] ?? 0}, vendor=${d.simLedgerBalances?.['sim:vendor'] ?? 0} (moved: ${d.summary?.totalSimMoved ?? 0} SIM)`, true],
      d.opsGuards?.healerProtected && ['Healer (Role 57)', `guardian refused: ${d.opsGuards.healerProtected.refused ? t('yes') : t('no')} (${d.opsGuards.healerProtected.reason ?? 'protected'})`],
      [t('wfEvidenceChain'), t('wfEvidenceFmt', { n: d.evidence.entries, ok: d.evidence.chainOk ? t('yes') : t('no') })],
      ['Demo SHA-256', d.demoHash, true],
    ]),
  );

  box.replaceChildren(...parts);
  $('g4DlJson').onclick = () => downloadJson(`tapemind-gate4-demo-${String(d.demoHash || 'run').slice(2, 14)}.json`, d);
}

async function runGate4DemoUi() {
  const btn = $('g4RunBtn');
  if (btn) btn.disabled = true;
  if ($('g4Empty')) $('g4Empty').hidden = true;
  const box = $('g4Result');
  if (!box) return;
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('g4Running') }));
  try {
    const params = new URLSearchParams({
      amount: $('g4Amount')?.value.trim() || '6',
      txCount: $('g4TxCount')?.value.trim() || '3',
      perTxCap: $('g4PerTx')?.value.trim() || '10',
      dailyCap: $('g4Daily')?.value.trim() || '15',
      recipient: $('g4Recipient')?.value || 'sim:vendor',
      operator: $('g4Operator')?.value.trim() ?? '',
      triggerStop: $('g4Stop')?.checked ? '1' : '0',
    });
    const d = await fetchJson(`/api/os/gate4-demo?${params.toString()}`);
    osState.g4Data = d;
    renderGate4Demo(d);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'GATE 4 ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------- Gate 5 Demo ----------
function renderGate5Demo(d) {
  const box = $('g5Result');
  if (!box) return;
  const tagClass = d.overallStatus === 'PROTECTED_TARGET_REFUSED' ? 'tag-warn' : 'tag-sandbox';
  const topProposal = d.evolver?.content?.proposals?.[0] ?? null;

  const parts = [
    el('p', { class: 'mock-banner', role: 'note', text: d.statement }),
    el('div', { class: 'actions mb-10' },
      el('span', { class: `status ${tagClass}`, text: d.overallStatus }),
      el('button', { type: 'button', class: 'secondary', id: 'g5DlJson', text: t('g5DlJson') }),
    ),
    el('h3', { text: t('g5SecEvolverRsi') }),
    kv([
      ['Evolver (Role 34)', `${d.evolver?.content?.finding ?? 'PROPOSAL_ONLY'}${topProposal ? ` (${topProposal.nandCount} NAND, depth ${topProposal.logicDepth})` : ''}`, true],
      ['RSI target (Role 35)', `${d.rsi.target}: refused=${d.rsi.refused ? t('yes') : t('no')}${d.rsi.reason ? ` (${d.rsi.reason})` : ''}${d.rsi.recommendation ? ` — ${d.rsi.recommendation}` : ''}`],
      [t('demoProtected'), `guardian refused=${d.rsi.protectedGuardianRefused ? t('yes') : t('no')}, selfApproved=${d.rsi.selfApproved ? t('yes') : t('no')}`, true],
    ]),
    el('h3', { text: t('g5SecOffline') }),
    kv([
      ['Dream (Role 33)', `${d.dream.count} synthetic scenarios, held-out overlap=${d.dream.overlappingWithHeldOut}, dataset=${String(d.dream.datasetVersion || '').slice(0, 14)}`, true],
      ['Time-Travel (Role 39)', `replayed=${d.timeTravel.replayed}, falseAllows=${d.timeTravel.falseAllows}, futureLeakage=${d.timeTravel.futureLeakage}`, true],
    ]),
    el('h3', { text: t('g5SecAlign') }),
    kv([
      ['Agent School (Role 37)', `${d.agentSchool.passed}/${d.agentSchool.tasksRun} PASS (grantsPermissions: ${d.agentSchool.grantsPermissions ? t('yes') : t('no')})`, true],
      ['Teacher (Role 36)', `accepted cards: ${d.teacher.accepted}, rejected unreviewed: ${d.teacher.rejected}`, true],
      ['Mirror (Role 38)', `consent=${d.mirror.consent ? t('yes') : t('no')}, refused=${d.mirror.refused ? t('yes') : t('no')}, privacyStripped=${d.mirror.privacyStripped ? t('yes') : t('no')}`, true],
      ['Queen (Role 18)', `proposed=${d.queen.proposed.length}, rejected=${d.queen.rejected.length} (${d.queen.rejected.map((r) => r.objective).join(', ') || t('none')})`],
      [t('wfEvidenceChain'), t('wfEvidenceFmt', { n: d.evidence.entries, ok: d.evidence.chainOk ? t('yes') : t('no') })],
      ['Demo SHA-256', d.demoHash, true],
    ]),
  ];

  box.replaceChildren(...parts);
  $('g5DlJson').onclick = () => downloadJson(`tapemind-gate5-demo-${String(d.demoHash || 'run').slice(2, 14)}.json`, d);
}

async function runGate5DemoUi() {
  const btn = $('g5RunBtn');
  if (btn) btn.disabled = true;
  if ($('g5Empty')) $('g5Empty').hidden = true;
  const box = $('g5Result');
  if (!box) return;
  box.hidden = false;
  box.replaceChildren(el('p', { class: 'hint', text: t('g5Running') }));
  try {
    const params = new URLSearchParams({
      currentNandCount: $('g5Nand')?.value.trim() || '40',
      dreamCount: $('g5DreamCount')?.value.trim() || '20',
      rsiTarget: $('g5RsiTarget')?.value || 'generator',
      mirrorConsent: $('g5MirrorConsent')?.checked ? '1' : '0',
    });
    const d = await fetchJson(`/api/os/gate5-demo?${params.toString()}`);
    osState.g5Data = d;
    renderGate5Demo(d);
  } catch (e) {
    box.replaceChildren(el('span', { class: 'status tag-bad', text: 'GATE 5 ERROR' }), el('p', { class: 'reason', text: e.message }));
  } finally {
    if (btn) btn.disabled = false;
  }
}
