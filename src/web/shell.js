import {walletPreview} from './profile.js';
import {ruleGuidance} from './rules.js';
import {directAnswer,relatedGuide,clarification} from './local-answers.js';
import {circuitNotes,replyLanguage,echoesInstructions} from './circuit-context.js';
import { chainBar, mountInspector, factoryPanel } from './public-inspector.js';
import { icon } from './icons.js';
// Shared navigation. Keep the two runtimes isolated and preserve their public URLs.
const $ = (s) => document.querySelector(s);
const os = !!$('.app-shell');
const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const lang = document.documentElement.dataset.locale || 'zh';
if (!os) document.documentElement.lang = lang==='zh'?'zh-CN':lang;
const t = (en, zh, bn) => (lang === 'zh' ? zh : lang === 'bn' ? bn : en);
const groups = [
  t('Workspace', '工作区', 'কর্মস্থান'),
  t('System', '系统', 'সিস্টেম'),
  t('Account', '账户', 'অ্যাকাউন্ট'),
];
const routes = [
  ['home', 'Dashboard', '总览', 'ড্যাশবোর্ড'],
  ['studio', 'Payment rule', '电路工作室', 'সার্কিট স্টুডিও'],
  ['copilot', 'AI Copilot', '智能助手', 'কোপাইলট'],
  ['builder', 'Builder', '构建器', 'বিল্ডার'],
  ['radar', 'Monitor', '雷达', 'রাডার'],
  ['explore', 'Explore', '探索', 'অনুসন্ধান'],
  ['community', 'Community', '社区', 'কমিউনিটি'],
  ['activity', 'Activity', '活动', 'কার্যক্রম'],
  ['tab-overview', 'TapeMind OS', '操作系统', 'TapeMind OS'],
  ['tab-demo', 'Gate control', '关卡控制', 'গেট নিয়ন্ত্রণ'],
  ['tab-gate3', 'Guardian', '守护', 'গার্ডিয়ান'],
  ['tab-gate4', 'Shadow checks', '影子检查', 'শ্যাডো যাচাই'],
  ['tab-gate5', 'Learning', '学习', 'শিক্ষণ'],
  ['tab-workflow', 'Workflow', '工作流', 'কর্মপ্রবাহ'],
  ['tab-roles', 'Role units', '角色单元', 'ভূমিকা'],
  ['tab-arena', 'Arena', '擂台', 'এরিনা'],
  ['tab-qualify', 'Qualification', '资格验证', 'যোগ্যতা'],
  ['tab-verify', 'Verification', '验证', 'যাচাই'],
  ['tab-watch', 'Watch', '监测', 'নজরদারি'],
  ['tab-candidate', 'Candidate', '候选电路', 'প্রার্থী'],
  ['tab-ready', 'Release readiness', '发布准备', 'প্রকাশ প্রস্তুতি'],
  ['tab-limits', 'Limits & sources', '限制和来源', 'সীমা ও উৎস'],
  ['wallet', 'Wallet', '钱包', 'ওয়ালেট'],
  ['settings', 'Settings', '设置', 'সেটিংস'],
];
routes.push(
  ['parallel','Parallel Reality','平行推演','সমান্তরাল বিশ্লেষণ'],
  ['projects','My projects','我的项目','আমার প্রকল্প'],
  ['templates','Templates','模板','টেমপ্লেট'],
  ['apps','App builder','应用构建器','অ্যাপ তৈরি'],
  ['passport','Circuit passport','电路护照','সার্কিট পাসপোর্ট'],
  ['developers','Developer tools','开发工具','ডেভেলপার টুলস']
);
const entries = routes.filter(([id])=>walletPreview||id!=='wallet').map(([id, ...names]) => ({
  id,
  label: t(...names),
  group: id.startsWith('tab-') ? 1 : ['wallet','settings'].includes(id) ? 2 : 0,
  names,
}));
function node(parent, tag, cls = '', label = '') {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = label;
  parent.append(e);
  return e;
}
function button(parent, label, fn) {
  const b = node(parent, 'button', '', label);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function link(parent, id, label, cls = '') {
  const a = node(
    parent,
    'a',
    cls,
    label || entries.find((r) => r.id === id).label,
  );
  const target = id.startsWith('tab-');
  a.href =
    (target === os
      ? ''
      : '/src/web/' + (target ? 'index' : 'studio') + '.html?lang=' + lang) +
    '#' +
    id;
  a.dataset.dest = id;
  if (cls !== 'tm-brand') a.prepend(icon(id));
  return a;
}
const shell = node(document.body, 'div', 'tm-ui');
document.body.prepend(shell);
const rail = node(shell, 'aside', 'tm-rail');
const brand = link(rail, 'home', 'TapeMind', 'tm-brand');
const bar = node(shell, 'div', 'tm-bar');
const fold = button(bar, '', () => {
  document.body.classList.toggle('tm-slim');
  save('tm.slim', String(document.body.classList.contains('tm-slim')));
});
fold.append(icon('panel'));
fold.setAttribute('aria-label', t('Toggle sidebar', '切换侧栏', 'সাইডবার'));
document.body.classList.toggle('tm-slim', read('tm.slim') === 'true');
const crumb = node(bar, 'strong');
const search = button(bar, t('Search', '搜索', 'খুঁজুন') + '  ⌘ K', () =>
  open(true),
);
search.setAttribute('aria-label', t('Search', '搜索', 'খুঁজুন'));
search.prepend(icon('search'));
const picker = node(bar, 'div', 'tm-picker');
const locale = node(picker, 'select');
locale.setAttribute('aria-label','Language');
const popup = node(picker,'div','tm-languages');
popup.hidden = true;
popup.setAttribute('role','group');
popup.setAttribute('aria-label',t('Choose language','选择语言','ভাষা বাছুন'));
node(popup,'strong','',t('Choose language','选择语言','ভাষা বাছুন'));
function choose(value) {
  popup.hidden = true;
  save('tapemind_lang',value);
  if(value===lang) return;
  const url = new URL(location.href);
  if(read('tapemind_lang')===value) url.searchParams.delete('lang');
  else url.searchParams.set('lang',value);
  if(url.href===location.href) location.reload();
  else location.assign(url.href);
}
for(const [value,label] of [['en','EN'],['zh','中文'],['bn','বাংলা']]){
  locale.add(new Option(label,value));
  const item=button(popup,{zh:'简体中文',en:'English',bn:'বাংলা'}[value],()=>choose(value));
  item.lang=value;
  if(value===lang) item.setAttribute('aria-current','true');
}
locale.value=lang;
locale.onchange=()=>choose(locale.value);
function closePopup(){ popup.hidden=true; }
locale.addEventListener('pointerdown',closePopup);
locale.addEventListener('focus',closePopup);
document.addEventListener('pointerdown',event=>{
  if(!picker.contains(event.target)) closePopup();
});
document.addEventListener('focusin',event=>{
  if(!picker.contains(event.target)) closePopup();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !popup.hidden){
    if(popup.contains(document.activeElement)) locale.focus();
    closePopup();
  }
});
window.addEventListener('hashchange',closePopup);
window.addEventListener('tm-welcome-done',event=>{
  if(!event.detail?.offerLanguage) return;
  popup.hidden=false;
  save('tm.languagePrompted','1');
},{once:true});
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
if(!os)import('./account.js').then(({mountAccount})=>mountAccount(bar,t));
const theme = button(bar, '', () =>
  paint(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'),
);
const themeChoices = new Map();
function paint(preference) {
  const dark = preference === 'system' ? systemTheme.matches : preference === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  theme.replaceChildren(icon(dark ? 'sun' : 'moon'));
  theme.title = t('Switch theme', '切换主题', 'থিম বদলান');
  theme.setAttribute('aria-label', theme.title);
  for (const [value, control] of themeChoices)
    control.setAttribute('aria-pressed', String(preference === value));
  save('tm.theme', preference);
}
const currentTheme = () => ['system','dark'].includes(read('tm.theme')) ? read('tm.theme') : 'light';
paint(currentTheme());
systemTheme.addEventListener('change', () => {
  if (currentTheme() === 'system') paint('system');
});
const dock = node(shell, 'div', 'tm-dock');
function renderDock() {
  dock.replaceChildren();
  link(dock,'home',t('Home','首页','হোম'));
  link(dock,'builder',t('Build','构建','তৈরি'));
  link(dock,'parallel',t('Review','推演','যাচাই'));
  link(dock,'projects',t('Projects','项目','প্রকল্প'));
  button(dock, t('More', '更多', 'আরও'), () => open(false)).prepend(icon('more'));
}
const dialog = node(shell, 'dialog', 'tm-dialog');
dialog.setAttribute('aria-label', search.textContent);
const row = node(dialog, 'div', 'tm-row');
const input = node(row, 'input');
input.type = 'search';
input.placeholder = t(
  'Find tools, roles or saved cases',
  '搜索工具、角色或记录',
  'টুল, ভূমিকা বা রেকর্ড খুঁজুন',
);
input.setAttribute('aria-label', input.placeholder);
button(row, t('Close', '关闭', 'বন্ধ'), () => dialog.close()).prepend(
  icon('close'),
);
chainBar(dialog, t);
const hits = node(dialog, 'div', 'tm-hits');
let roles = [];
function saved() {
  try {
    return JSON.parse(read('tm.studio.v1'))
      .filter(
        (c) =>
          c &&
          [c.x, c.y].every((x) => Number.isInteger(x) && x >= 0 && x <= 15) &&
          ['mux-chain', 'borrow-ripple'].includes(c.id),
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}
const dashboardMenu = ['home','projects','builder','parallel','apps','passport','copilot','radar','explore',
  'tab-gate3','tab-verify','tab-watch',...(walletPreview?['wallet']:[]),'settings'];
const primary = ['home','builder','parallel','projects','templates','copilot','tab-verify','settings'];
const byId = new Map(entries.map(entry=>[entry.id,entry]));
const ordered = [...new Set([...primary.slice(0,5), ...byId.keys()])]
  .sort((a,b)=>byId.get(a).group-byId.get(b).group);
function links(parent, q = '') {
  parent.replaceChildren();
  const simple = !q && document.body.classList.contains('tm-simple');
  const dashboard = simple && parent===navigation && navigation.dataset.page==='home';
  const ids = dashboard ? dashboardMenu : simple ? primary : ordered;
  let lastGroup;
  for (const id of ids) {
    const r = byId.get(id);
    const group = simple && r.group===1 ? 0 : r.group;
    if (!q && group !== lastGroup) node(parent, 'div', 'tm-label', groups[group]);
    lastGroup = group;
    if (![r.id, ...r.names].join(' ').toLowerCase().includes(q)) continue;
    const label = dashboard && lang==='en' ? ({builder:'3D Builder',copilot:'Copilot'})[id] || r.label : r.label;
    const a = link(parent, r.id, label);
    a.title = label;
    a.setAttribute('aria-label', label);
  }
  if (!q) return;
  for (const r of roles) {
    if (![r.key, r.name, r.id].join(' ').toLowerCase().includes(q)) continue;
    const a = link(parent, 'tab-roles', r.id + ' · ' + r.name);
    a.href =
      '/src/web/index.html?lang=' +
      lang +
      '&role=' +
      encodeURIComponent(r.key) +
      '#tab-roles';
  }
  for (const [i, c] of saved().entries()) {
    const label = c.id + ' · ' + c.x + ' / ' + c.y;
    if (label.includes(q))
      link(parent, 'activity', label).href =
        '/src/web/studio.html?lang=' + lang + '&case=' + i + '#activity';
  }
  if (!parent.childElementCount)
    node(parent, 'p', '', t('No matches', '无结果', 'কিছু পাওয়া যায়নি'));
}
const workspaceMode = node(rail,'select','tm-mode');
workspaceMode.setAttribute('aria-label', t('Workspace mode','工作区模式','কাজের মোড'));
workspaceMode.add(new Option(t('Simple','简洁','সহজ'),'simple'));
workspaceMode.add(new Option(t('Developer','开发者','ডেভেলপার'),'developer'));
const mobileMode=workspaceMode.cloneNode(true);
dialog.insertBefore(mobileMode,hits);
const navigation=node(rail,'div');
const modeControls=[workspaceMode,mobileMode];
function setMode(value){
  const mode=value==='developer'?'developer':'simple';
  document.body.classList.toggle('tm-simple',mode==='simple');
  for(const control of modeControls) control.value=mode;
  delete navigation.dataset.page;
  if(dialog.open)links(hits,input.value.trim().toLowerCase());
  sync();
}
setMode(read('tm.mode'));
function changeMode(event){
  save('tm.mode',event.target.value);
  setMode(event.target.value);
}
for(const control of modeControls) control.onchange=changeMode;
function open(query) {
  input.value = '';
  links(hits);
  dialog.showModal();
  if (query) input.focus();
  else hits.querySelector('a').focus();
  if (!roles.length)
    fetch('/api/os/roles')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.roles)) {
          roles = d.roles;
          if (input.value) input.oninput();
        }
      })
      .catch(() => {});
}
hits.onclick = (e) => {
  if (e.target.closest('a')) dialog.close();
};
input.oninput = () => links(hits, input.value.trim().toLowerCase());
input.onkeydown = (e) => {
  if (e.key === 'Enter') hits.querySelector('a')?.click();
};
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    open(true);
  }
});
function sync() {
  const active =
    byId.get(location.hash.slice(1).split('?')[0]) || byId.get(os ? 'tab-overview' : 'home');
  const page = active.id==='home' ? 'home' : 'workspace';
  if(navigation.dataset.page!==page){
    navigation.dataset.page=page;
    renderDock();
    links(navigation);
  }
  crumb.textContent = active.label;
  document.title = active.label + ' · TapeMind';
  for (const a of shell.querySelectorAll('[data-dest]')) {
    if (a.dataset.dest === active.id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  rail
    .querySelector('div a[aria-current]')
    ?.scrollIntoView({ block: 'nearest' });
}
window.addEventListener('hashchange', sync);
if (os) {
  if (document.documentElement.lang.split('-')[0] !== lang)
    document.querySelector('.lang-btn[data-lang="' + lang + '"]')?.click();
  const role = new URLSearchParams(location.search).get('role');
  if (role && location.hash === '#tab-roles') {
    $('#roleSearch').value = role;
    $('#roleSearch').dispatchEvent(new Event('input'));
  }
} else {
  $('#lang').onclick=()=>choose(lang==='zh'?'en':'zh');
  for (const [id, key] of Object.entries({
    build: 'verify',
    report: 'download',
    app: 'download',
    save: 'save',
    'edit-design': 'builder',
  })) {
    $('#' + id)?.prepend(icon(key));
  }
  for (const a of document.querySelectorAll('#tools a'))
    a.prepend(icon(a.hash.slice(1)));
  const home = $('#home'),
    settings = $('#settings');
  const hero = node(home, 'div', 'tm-hero');
  const heading=node(hero,'h1','',t('Circuit Studio','电路工作室','সার্কিট স্টুডিও'));
  heading.id='compose-title';
  const form=node(hero,'form','tm-compose');
  const field=node(form,'textarea');
  field.setAttribute('aria-labelledby',heading.id);
  field.rows=1;
  field.maxLength=500;
  field.required=true;
  field.placeholder=t('Describe a circuit or logic rule…','描述你想要的电路或逻辑规则…','আপনার সার্কিট বা লজিকের বর্ণনা দিন…');
  const cloud=['tapemind-demo.netlify.app','tapemind.xyz','www.tapemind.xyz'].includes(location.hostname);
  const ideas=node(form,'div','tm-ideas');
  for(const example of [t('XOR gate','异或门','XOR গেট'),t('4-input AND','4 输入与门','৪ ইনপুট AND'),t('Limit 10','上限 10','সীমা ১০')]){
    button(ideas,example,()=>{
      if(pending)return;
      field.value=example;
      field.dispatchEvent(new Event('input'));
      field.focus();
    });
  }
  const actions=node(form,'div','tm-compose-actions');
  const initial=cloud?t('Sent to AI. Omit secrets.','将发送给 AI，请勿输入敏感信息。','AI-তে পাঠানো হবে। গোপন তথ্য দেবেন না।'):t('Runs in your browser.','仅在浏览器中运行。','ব্রাউজারেই চলবে।');
  const tip=node(actions,'span','',initial);
  tip.id='compose-tip';
  tip.setAttribute('role','status');
  field.setAttribute('aria-describedby',tip.id);
  const generate=node(actions,'button','tm-create',t('Generate','生成','তৈরি করুন'));
  generate.append(' →');
  generate.type='submit';
  field.oninput=()=>{
    tip.classList.remove('tm-reply');
    tip.textContent=initial;
    field.setCustomValidity('');
  };
  const receipt=node($('#apps'),'p','tm-receipt');
  $('#apps').prepend(receipt);
  receipt.hidden=true;
  let pending;
  // Reuse a few successful answers only in this page, never across visitors.
  const recentAnswers=new Map();
  window.addEventListener('pagehide',()=>recentAnswers.clear());
  window.addEventListener('hashchange',()=>{
    if(pending)pending.abort();
    if(!location.hash.startsWith('#apps?'))receipt.hidden=true;
  });
  $('#apps').addEventListener('change',()=>{receipt.hidden=true});
  $('#apps').addEventListener('click',e=>{if(e.target.closest('#ca-own'))receipt.hidden=true});
  field.onkeydown=e=>{
    if(e.key==='Enter' && !e.shiftKey && !e.isComposing){
      e.preventDefault();
      form.requestSubmit();
    }
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(pending)return;
    const prompt=field.value.trim();
    if(!prompt){field.setCustomValidity(field.placeholder);field.reportValidity();return}
    tip.classList.remove('tm-reply');
    const controller=new AbortController();
    pending=controller;
    hero.setAttribute('aria-busy','true');
    const timeout=setTimeout(()=>controller.abort(),35000);
    generate.disabled=ideas.inert=field.readOnly=true;
    let mode;
    const replyLang=replyLanguage(prompt,lang);
    const notes=replyLang==='bn'?'':circuitNotes(prompt,replyLang).join('\n');
    const basics=replyLang==='zh'?'电路原理':'Circuit principles';
    const guideLabel=replyLang==='zh'?'本地指南':replyLang==='bn'?'স্থানীয় নির্দেশিকা':'Local guide';
    let guide;
    const showGuide=()=>{
      tip.classList.add('tm-reply');
      tip.textContent=guideLabel+' · '+(guide||clarification(prompt,replyLang));
    };
    const showModel=text=>{
      tip.classList.add('tm-reply');
      tip.textContent=notes?basics+'\n'+notes+'\n\n':'';
      node(tip,'span','tm-model-answer',t('AI reply · Check important details.','AI 回答 · 请核实重要信息。','AI উত্তর · গুরুত্বপূর্ণ তথ্য যাচাই করুন।')+'\n'+text);
    };
    try{
      const rule=ruleGuidance(prompt,replyLang);
      if(rule){
        tip.classList.add('tm-reply');
        tip.textContent=rule.message;
        if(rule.and){
          const {describeCircuit}=await import('./apps.js');
          node(tip,'a','',t('Open two-input AND','打开双输入与门','দুই ইনপুটের AND খুলুন')).href=describeCircuit('2-input AND');
        }else if(rule.builder)link(tip,'builder');
        return;
      }
      const fact=directAnswer(prompt,replyLang);
      if(fact){
        tip.classList.add('tm-reply');
        tip.textContent=fact;
        return;
      }
      const key=replyLang+'\n'+prompt;
      const cached=recentAnswers.get(key);
      if(cached&&Date.now()<cached.expires){showModel(cached.text);return}
      const thinking=t('Thinking…','思考中…','ভাবছি…');
      tip.textContent=thinking;
      const [{generateCircuit,studioMode},{solveCircuit}]=await Promise.all([
        import('./suggest.js'),import('./circuit-solver.js')
      ]);
      controller.signal.throwIfAborted();
      mode=studioMode(prompt,t);
      const solved=mode!=='build'&&solveCircuit(prompt,replyLang);
      if(solved){
        tip.classList.add('tm-reply');
        tip.textContent=solved;
        return;
      }
      if(mode!=='build'){
        guide=relatedGuide(prompt,replyLang)||notes;
        if(guide)tip.textContent=guideLabel+' · '+guide+'\n'+thinking;
      }
      // Studio already has a synchronous guide. Don't wait for a second
      // inference runtime after an API failure.
      const {route,spec,answer}=await generateCircuit(prompt,t,controller.signal,cloud,undefined,replyLang,mode,false);
      const local=!spec;
      if(controller.signal.aborted)throw Error('aborted');
      if(answer){
        if(echoesInstructions(answer)||/withheld|已隐藏/.test(answer)){showGuide();return}
        if(answer.trim()){
          recentAnswers.delete(key);
          if(recentAnswers.size>=12)recentAnswers.delete(recentAnswers.keys().next().value);
          recentAnswers.set(key,{text:answer,expires:Date.now()+300000});
        }
        showModel(answer);
        return;
      }
      if(route){
        receipt.textContent=(local?t('Built locally','本地生成','স্থানীয়ভাবে তৈরি'):t('Circuit Studio','电路工作室','সার্কিট স্টুডিও'))+(spec?' · '+spec+' · '+t('AI suggestion. Check the rule below.','AI 建议，请核对以下规则。','AI-এর প্রস্তাব। নিচের নিয়মটি মিলিয়ে নিন।'):'');
        receipt.hidden=false;
        tip.textContent=initial;
        location.hash=route;
      }else throw Error('unsupported');
    }catch(err){
      if(mode!=='build'){
        if(controller.signal.aborted&&location.hash&&!location.hash.startsWith('#home')){tip.textContent=initial;return}
        if(err.message==='capacity'){
          tip.classList.add('tm-reply');
          tip.textContent=(replyLang==='zh'?'AI 正忙，请稍后重试。':replyLang==='bn'?'সহকারী ব্যস্ত। একটু পরে আবার চেষ্টা করুন।':'AI is busy. Please try again shortly.')+
            (guide?'\n'+guideLabel+' · '+guide:'');
        }else if(err.message==='request'){
          tip.classList.add('tm-reply');
          tip.textContent=t('Remove links and sensitive information, then try again.','请移除链接和敏感信息后重试。','লিংক ও গোপন তথ্য সরিয়ে আবার চেষ্টা করুন।');
        }else{
          guide ||= relatedGuide(prompt,replyLang)||notes;
          showGuide();
        }
        return;
      }
      tip.textContent=['unsupported','request'].includes(err.message)
        ?t('Try XOR, 4-input AND, NOT or Limit 10 (0–15).','请输入异或门、4输入与门、非门或上限 10（0–15）。','XOR, ৪ ইনপুট AND, NOT বা সীমা ১০ (০–১৫) লিখুন।')
        :err.message==='conflict'?t('Rule mismatch. Please rephrase your circuit.','规则不一致，请重新描述。','নিয়ম মেলেনি। অন্যভাবে লিখুন।')
        :t('Try again shortly or open the builder.','请稍后重试或打开构建器。','কিছুক্ষণ পর চেষ্টা করুন বা বিল্ডার খুলুন।');
    }finally{
      clearTimeout(timeout);
      pending=null;
      hero.removeAttribute('aria-busy');
      generate.disabled=ideas.inert=field.readOnly=false;
    }
  };
  link(hero,'builder',t('Open builder','打开构建器','বিল্ডার খুলুন'));
  link(hero,'templates',t('Use a template','使用模板','টেমপ্লেট')).querySelector('svg').replaceWith(icon('apps'));
  const overview=node(home,'div','tm-overview');
  import('./dashboard.js').then(({scene,dashboard,templates})=>{
    templates($('#templates'),t,node);
    scene(hero,t);
    return dashboard(overview,t,node,link,read);
  }).catch(()=>{
    overview.hidden=true;
    if(!$('#templates').childElementCount)
      node($('#templates'),'p','',t('Templates unavailable. Reload to try again.','模板暂不可用，请刷新。','টেমপ্লেট পাওয়া যায়নি। আবার লোড করুন।'));
  });
  const quick=node(home,'div','tm-quick');
  for(const [id,label,copy] of [
    ['apps',t('Create','创建','তৈরি'),t('Turn a rule into an app','生成应用','নিয়ম থেকে অ্যাপ')],
    ['passport',t('Verify','验证','যাচাই'),t('Test your design','检查设计','ডিজাইন পরীক্ষা')],
    ['explore',t('Explore','探索','দেখুন'),t('Find tools and examples','查找工具和示例','টুল ও উদাহরণ')],
    ['radar',t('Monitor','监测','পর্যবেক্ষণ'),t('Watch on-chain changes','跟踪链上变化','চেইনে পরিবর্তন দেখুন')]
  ]){const a=link(quick,id,label);node(a,'span','',copy)}
  const guide=node(home,'details','tm-guide');
  node(guide,'summary','',t('Quick start · Try the XOR circuit','快速开始 · 试用 XOR 电路','শুরু করুন · XOR সার্কিট'));
  node(guide,'p','',t('Open the builder and choose XOR. Switch A on and B off. The output is 1. Switch both on and it becomes 0. Open Circuit passport to check all four combinations.','打开构建器并选择 XOR。只开启 A 时输出 1，同时开启 A、B 时输出 0。打开电路护照核对四种组合。','বিল্ডারে XOR বাছুন। শুধু A চালু হলে ফল ১। দুটো চালু হলে ফল ০। পাসপোর্টে চারটি ফল পরীক্ষা করুন।'));
  link(guide,'builder');
  const grid = node(home, 'div', 'tm-grid');
  const status = node(grid, 'article'),
    runs = node(grid, 'article');
  node(status, 'h2', '', t('System status', '系统状态', 'সিস্টেমের অবস্থা'));
  const state = node(status, 'p');
  state.setAttribute('role', 'status');
  const counts = node(status, 'div', 'tm-counts');
  const gates = node(home, 'article','tm-engineering');
  node(gates, 'h2', '', t('Gate control', '关卡控制', 'গেট নিয়ন্ত্রণ'));
  const gateGrid = node(gates, 'div', 'tm-gates');
  const ids = [
    'tab-demo',
    'tab-verify',
    'tab-arena',
    'tab-gate3',
    'tab-gate4',
    'tab-gate5',
  ];
  for (const [i, id] of ids.entries()) {
    const a = link(gateGrid, id);
    a.prepend(
      node(document.createDocumentFragment(), 'small', '', 'G' + i + ' ↗'),
    );
  }
  node(
    gates,
    'p',
    '',
    t(
      'G1 watches a verified circuit. G3 records a local review. G4 compares a BSC read with local results. Release stays locked.',
      'G1 监测已验证电路，G3 记录本地复核，G4 比较链上与本地结果。发布保持锁定。',
      'স্যান্ডবক্স টুল · প্রকাশের আগে পর্যালোচনা প্রয়োজন।',
    ),
  );
  link(
    gates,
    'tab-watch',
    t('G1 · Watch a baseline', 'G1 · 监测基线', 'G1 · পর্যবেক্ষণ'),
  );
  link(gates, 'tab-ready');
  factoryPanel(home, t);
  const refresh = button(status, t('Refresh', '刷新', 'রিফ্রেশ'), async () => {
    refresh.disabled = true;
    counts.replaceChildren();
    state.textContent = '…';
    try {
      const res = await fetch('/api/os/overview', {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (
        data.environment !== 'sandbox' ||
        data.liveActions !== 'DISABLED' ||
        !Number.isInteger(data.counts.roles)
      )
        throw Error();
      state.textContent =
        t(
          'BSC reads available · External actions disabled',
          '可读取 BSC · 外部操作已禁用',
          'স্যান্ডবক্স · লাইভ কাজ বন্ধ',
        ) +
        ' · ' +
        new Date().toLocaleTimeString(lang);
      link(counts, 'tab-roles', data.counts.roles + ' ' + byId.get('tab-roles').label);
      for (const [name, count] of Object.entries(data.counts.byMode))
        node(counts, 'div', '', name + ' · ' + count);
    } catch {
      state.textContent = t('Status unavailable', '状态不可用', 'অবস্থা অজানা');
    } finally {
      refresh.disabled = false;
    }
  });
  refresh.prepend(icon('refresh'));
  refresh.click();
  chainBar(status, t);
  function recent() {
    runs.replaceChildren();
    node(runs, 'h2', '', byId.get('activity').label);
    const list = saved();
    if (!list.length)
      node(
        runs,
        'p',
        '',
        t(
          'No saved simulations yet.',
          '尚无保存的模拟。',
          'এখনও কোনো সিমুলেশন সংরক্ষিত নেই।',
        ),
      );
    for (const [i, c] of list.slice(0, 3).entries()) {
      const a = link(
        runs,
        'activity',
        c.id + '  ·  ' + c.x + ' / ' + c.y,
        'tm-case',
      );
      a.onclick = (e) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('tm-case', { detail: i }));
      };
    }
    link(runs, 'activity', byId.get('activity').label + ' →');
  }
  recent();
  window.addEventListener('hashchange', recent);
  node(settings, 'h1', '', byId.get('settings').label);
  if (lang === 'bn')
    node(settings, 'p', '', 'স্টুডিওর কিছু টুল ইংরেজিতে দেখানো হয়।');
  node(
    settings,
    'p',
    '',
    t(
      'Theme and language are stored in this browser. Saved simulations stay on this device.',
      '主题、语言和模拟保存在此浏览器中。',
      'থিম, ভাষা এবং সিমুলেশন এই ব্রাউজারে থাকে।',
    ),
  );
  const options = node(settings,'article','tm-preferences');
  node(options,'h2','',t('Appearance','外观','চেহারা'));
  const palette = node(options,'div','tm-palette');
  for(const [value,label] of [
    ['light',t('Light','浅色','হালকা')],
    ['dark',t('Dark','深色','গাঢ়')],
    ['system',t('System','跟随系统','সিস্টেম')],
  ]) {
    const choice=button(palette,label,()=>paint(value));
    choice.dataset.palette=value;
    choice.setAttribute('aria-pressed',String(currentTheme()===value));
    themeChoices.set(value,choice);
  }
  const defaultLocale = node(options,'label','',t('Default language','默认语言','ডিফল্ট ভাষা'));
  const language=node(defaultLocale,'select');
  for(const [code,name] of [['en','English'],['zh','中文'],['bn','বাংলা']])
    language.add(new Option(name,code,false,code===lang));
  language.onchange=()=>choose(language.value);
  const modeLabel=node(options,'label','',workspaceMode.getAttribute('aria-label'));
  const mode=workspaceMode.cloneNode(true);
  modeLabel.append(mode);
  mode.value=workspaceMode.value;
  mode.onchange=changeMode;
  modeControls.push(mode);
  node(options,'p','',t('Developer mode shows all tools. Search can find any tool in either mode.','开发者模式显示所有工具。两种模式均可搜索全部工具。','ডেভেলপার মোডে সব টুল দেখা যায়। যেকোনো মোডে সব টুল খুঁজতে পারেন।'));
  link(settings, 'tab-limits');
  link(settings, 'activity');
  if (lang === 'bn') node(bar, 'span', 'tm-fallback', 'EN');
}
sync();

if (os) {
  import('./live-review.js')
    .then((m) => m.mountReview(t))
    .catch(() => {
      const note = document.createElement('p');
      note.textContent = t(
        'Live review unavailable. Reference locked.',
        '核查不可用。',
        'যাচাই অনুপলব্ধ।',
      );
      $('#main').prepend(note);
    });
}
if (os) mountInspector(t);

window.dispatchEvent(new Event('tm-shell-ready'));

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
document.addEventListener('click',e=>{
  if(reduced.matches||!e.isTrusted)return;
  const el=e.target.closest('button,a,summary,[role="button"],select');
  if(!el||el.disabled||!el.animate)return;
  el.animate([{scale:'0.964',filter:'brightness(1.14)'},{scale:'1.009',offset:.62},{scale:'1',filter:'none'}],{duration:245,easing:'ease-out'});
},true);
