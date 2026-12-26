import {walletPreview} from './profile.js';
import {parseLimit,limitHint} from './rules.js';
import {compileConstruction,evalIr} from '../candidate/compiler.js';
import {normalizeSpec,specHash} from '../core/spec.js';
import {builtinArenaCandidates,runArena} from '../arena/arena.js';
import {translations} from './studio-zh.js';
const $=id=>document.getElementById(id);
const locale=document.documentElement.dataset.locale || 'zh';
const zh=locale==='zh';
const tr=(en,cn)=>zh?cn:en;
if(zh){
  document.documentElement.lang='zh-CN';
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walk.nextNode()){
    const node=walk.currentNode;
    node.data=translations[node.data.trim()]??node.data;
  }
  $('prompt').placeholder='上限 10';
  $('lang').textContent='English';
}
$('lang').onclick=()=>{location.search=zh?'?lang=en':'?lang=zh'};
const pages=['parallel','templates','projects','apps','passport','developers','home','settings','studio','explore','activity','wallet','copilot','builder','radar','community'];
if(!walletPreview){
  pages.splice(pages.indexOf('wallet'),1);
  $('tabs').querySelector('[href="#wallet"]')?.remove();
  $('wallet')?.remove();
}
function route(){
  const id=pages.includes(location.hash.slice(1).split('?')[0])?location.hash.slice(1).split('?')[0]:'home';
  for(const key of pages)$(key).hidden=key!==id;
  for(const a of $('tabs').children){
    if(a.hash==='#'+id)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  if(id==='activity')historyView();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
for(const [key,en,cn] of [
  ['verify','Verify a circuit','验证电路'],['watch','Watch for changes','监测变化'],['candidate','Compile a candidate','编译候选电路'],['arena','Optimization arena','优化擂台'],['roles','73 specialist roles','73 个专业角色'],['workflow','Run a local workflow','运行本地流程'],['gate3','Guardian review','守护审核'],['gate4','Simulated execution','模拟执行'],['gate5','Learning proposals','学习提案'],['ready','Release readiness','发布准备情况']
]){
  const a=document.createElement('a');
  a.href='/src/web/index.html?lang='+(zh?'zh':locale==='bn'?'bn':'en')+'#tab-'+key;
  a.textContent=tr(en,cn)+' ↗';
  $('tools').append(a);
}
const read=()=>[+$('amount').value,+$('cap').value];
const pins=(x,y)=>Array.from({length:8},(_,i)=>((i<4?x:y)>>(i%4))&1);
let ir,report,design='borrow-ripple',runs=0;
function refresh(){
  const [x,y]=read();
  $('av').value=x;$('cv').value=y;
  if(!ir)return;
  const yes=evalIr(ir,pins(x,y))[0];
  $('verdict').textContent=(yes?tr('Allow','允许'):tr('Reject','拒绝'))+'   ·   '+x+(yes?' ≤ ':' > ')+y;
  $('verdict').classList.toggle('stop',!yes);
  const active=$('map').children[(15-y)*16+x];
  for(const cell of $('map').children){
    cell.setAttribute('aria-pressed',cell===active);
    cell.tabIndex=cell===active?0:-1;
  }
  const s=[0,1,...pins(x,y)];
  $('signals').textContent=ir.gates.map(({a,b})=>{
    const id=s.length;
    s.push(1-(s[a]&s[b]));
    return '#'+id+'   NAND('+a+', '+b+') → '+s[id];
  }).join('\n');
}
function set(x,y){
  $('amount').value=x;$('cap').value=y;refresh();
}
function choose(id){
  design=id;ir=compileConstruction(id);
  $('map').replaceChildren();
  for(let y=15;y>=0;y--)for(let x=0;x<16;x++){
    const cell=document.createElement('button');
    const yes=evalIr(ir,pins(x,y))[0];
    cell.className=yes?'yes':'';
    cell.title=tr('Amount ','金额 ')+x+tr(', limit ','，上限 ')+y+' · '+(yes?tr('Allow','允许'):tr('Reject','拒绝'));
    cell.setAttribute('aria-label',cell.title);
    cell.onclick=()=>set(x,y);
    $('map').append(cell);
  }
  for(const button of $('designs').children)button.setAttribute('aria-pressed',button.dataset.id===id);
  refresh();
}
$('map').onkeydown=e=>{
  const move={ArrowUp:-16,ArrowDown:16,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!move)return;
  e.preventDefault();
  const index=[...$('map').children].indexOf(e.target);
  if((move===1&&index%16===15)||(move===-1&&index%16===0))return;
  const cell=$('map').children[index+move];
  if(cell){cell.click();cell.focus()}
};
$('amount').oninput=$('cap').oninput=refresh;
$('rule').onsubmit=e=>{
  e.preventDefault();
  const input=$('prompt').value;
  const cap=parseLimit(input)?.value;
  const applied=cap!==undefined;
  $('hint').textContent=limitHint(input,locale) || (applied
    ? locale==='bn'?'সীমা প্রয়োগ করা হয়েছে':tr('Limit applied','已设置上限')
    : locale==='bn'?'সীমা ০ থেকে ১৫ পর্যন্ত দিন।':tr('Use “Allow up to N” with N from 0 to 15.','请输入“上限 N”，N 为 0 到 15。'));
  if(applied)set(read()[0],cap);
};
async function verify(){
  $('build').disabled=true;
  report=ir=null;
  for(const id of ['save','app','report','edit-design'])$(id).disabled=true;
  for(const id of ['map','signals','designs','verdict','notice'])$(id).replaceChildren();
  try{
    const response=await fetch('/examples/specs/spend-cap.json');
    const spec=normalizeSpec(await response.json()).spec;
    const candidates=await builtinArenaCandidates(await specHash(spec));
    const result=await runArena(spec,candidates);
    if(result.candidates.length!==2||!result.candidates.every(c=>c.passed))throw Error();
    for(const c of result.candidates){
      const b=document.createElement('button');
      b.dataset.id=c.id;
      b.textContent=c.id+'\n'+c.metrics.nandCount+' NAND · '+tr('Depth ','深度 ')+c.metrics.logicDepth+' · 256/256';
      b.onclick=()=>choose(c.id);
      $('designs').append(b);
    }
    choose(design);
    report=result;
    $('summary').textContent=tr('Both designs passed all 256 input pairs. Select one to inspect or export.','两种设计均通过全部 256 组输入。请选择并查看或导出。')+' · '+(++runs);
    for(const id of ['save','app','report','edit-design'])$(id).disabled=false;
  }catch{
    $('summary').textContent=$('verdict').textContent=tr('Verification unavailable. Export disabled.','验证不可用，已禁止导出。');
  }finally{$('build').disabled=false}
}
$('build').onclick=verify;
$('edit-design').textContent=tr('Replace Builder design with this circuit →','用此电路替换编辑器设计 →');
$('edit-design').onclick=()=>{
 if(!report||!ir||!$('b-template'))return;
 const [x,y]=read();
 window.dispatchEvent(new CustomEvent('tm-load',{detail:{inputs:8,gates:ir.gates.map(({a,b})=>[a,b]),sample:x+16*y}}));
};
function download(filename,type,content){
  const a=document.createElement('a');
  a.download=filename;a.href=URL.createObjectURL(new Blob([content],{type}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('report').onclick=()=>{
  if(!report)return;
  const [amount,cap]=read();
  download('tapemind-evidence.json','application/json',JSON.stringify({stage:report.stage,design,amount,cap,allow:evalIr(ir,pins(amount,cap))[0],arena:report},null,2));
};
$('app').onclick=()=>{
  if(!report)return;
  const [x,y]=read();
  const html=`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>TapeMind • ${design}</title><style>body{max-width:32rem;margin:8vh auto;background:#103c35;color:white;font:18px system-ui;padding:20px}input{width:100%;margin:20px 0}h2{color:#91e8af}</style>
  <small>LOCAL ONLY — NOT TAPED OUT</small><h1>TapeMind / ${design}</h1>
  <label>${tr('Amount','金额')}<input id="x" type="range" min="0" max="15" value="${x}"></label>
  <label>${tr('Limit','上限')}<input id="y" type="range" min="0" max="15" value="${y}"></label><h2 id="out" aria-live="polite"></h2>
  <script>const gates=${JSON.stringify(ir.gates)};
  function show(){const a=+document.querySelector('#x').value,b=+document.querySelector('#y').value;
  const s=[0,1,...Array.from({length:8},(_,i)=>((i<4?a:b)>>(i%4))&1)];
  for(const g of gates)s.push(1-(s[g.a]&s[g.b]));
  document.querySelector('#out').textContent=a+(s.at(-1)?' ≤ ':' > ')+b+' · '+(s.at(-1)?'${tr('Allow','允许')}':'${tr('Reject','拒绝')}')}
  document.oninput=show;show()</script>`;
  download('tapemind-simulator.html','text/html',html);
};
const key='tm.studio.v1';
function cases(){
  const a=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(a))throw Error();
  return a.filter(r=>r&&[r.x,r.y].every(n=>Number.isInteger(n)&&n>=0&&n<=15)&&['mux-chain','borrow-ripple'].includes(r.id)).slice(0,20);
}
$('save').onclick=()=>{
  if(!report)return;
  const [x,y]=read();
  try{
    localStorage.setItem(key,JSON.stringify([{x,y,id:design},...cases()].slice(0,20)));
    $('notice').textContent=tr('Saved to Activity.','已保存到活动记录。');
  }catch{$('notice').textContent=tr('Storage unavailable','存储不可用')}
};
function historyView(){
  const h=$('history');h.replaceChildren();
  try{
    const list=cases();
    if(!list.length)h.textContent=tr('No saved cases yet.','暂无记录。');
    for(const {x,y,id} of list){
      const b=document.createElement('button');
      b.textContent=id+' · '+x+(x<=y?' ≤ ':' > ')+y+' ↗';
      b.onclick=()=>{design=id;if(report)choose(id);set(x,y);location.hash='studio'};
      h.append(b);
    }
  }catch{h.textContent=tr('Storage unavailable','存储不可用')}
}
$('clear').onclick=()=>{try{localStorage.removeItem(key)}finally{historyView()}};
if(walletPreview){
  let epoch=0;
  $('address').oninput=()=>{epoch++;$('funds').textContent=''};
  $('balance').onsubmit=async e=>{
    e.preventDefault();
    const address=$('address').value;
    if(!/^0x[0-9a-fA-F]{40}$/.test(address))return;
    const current=++epoch;
    $('funds').textContent=tr('Checking…','检查中…');
    try{
      const res=await fetch('https://bsc-testnet-rpc.publicnode.com',{method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json'},body:JSON.stringify([['eth_chainId',[]],['eth_getBalance',[address,'latest']]].map(([method,params],id)=>({method,params,id,jsonrpc:'2.0'})))});
      const rows=await res.json();
      if(!res.ok||!Array.isArray(rows)||rows.length!==2||!rows.every(r=>r.jsonrpc==='2.0'&&!r.error)||rows.find(r=>r.id===0)?.result!=='0x61')throw Error();
      const hex=rows.find(r=>r.id===1)?.result;
      if(typeof hex!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/.test(hex))throw Error();
      const digits=BigInt(hex).toString().padStart(19,'0');
      if(current===epoch)$('funds').textContent=digits.slice(0,-18)+'.'+digits.slice(-18)+' tBNB';
    }catch{if(current===epoch)$('funds').textContent=tr('Balance unavailable. Network or response check failed.','无法获取余额，网络或响应检查失败。')}
  };
}
route();refresh();verify();
function restore(i){
  if(!Number.isInteger(i)||i<0||i>=20)return;
  historyView();$('history').children[i]?.click();
}
window.addEventListener('tm-case',e=>restore(e.detail));
const selected=new URLSearchParams(location.search).get('case');
if(location.hash==='#activity'&&selected!==null)restore(Number(selected));

window.addEventListener('tm-load',()=>{location.hash='builder'});
async function start(id){
  try{
    const {mount}=await ({
      copilot:()=>import('./copilot.js'),
      community:()=>import('./community.js'),
      radar:()=>import('./radar.js'),
      builder:()=>import('./builder.js')
    })[id]();
    await mount($(id),id==='builder'?zh:locale);
  }catch(error){
    $(id).textContent=tr('Tool unavailable. Refresh to reload.','工具暂不可用，请刷新。');
    console.error(id,error.message);
  }
}

const localize=(en,cn,bn)=>zh?cn:locale==='bn'?(bn||en):en;
async function feature(id,load){
  try{await load($(id),localize)}
  catch(error){console.error(id,error.message);$(id).textContent=tr('Tool unavailable. Refresh to reload.','工具暂不可用，请刷新。')}
}
await Promise.all([
  feature('parallel', async (...a)=>(await import('./parallel.js')).mountParallel(...a)),
  feature('developers', async (...a)=>(await import('./developers.js')).mountDevelopers(...a)),
  feature('projects', async (...a)=>(await import('./projects.js')).mountProjects(...a)),
  feature('apps', async (...a)=>(await import('./apps.js')).mountApps(...a)),
  feature('passport', async (...a)=>(await import('./passport.js')).mountPassport(...a))
]);
await Promise.all(['copilot','community','radar'].map(start));
await start('builder');
window.dispatchEvent(new Event('tm-page-ready'));
