// A single local NAND evaluator supplies the editor, offline page and sandboxed embed.
import {compileConstruction} from '../candidate/compiler.js';
import {assess, validateDesign} from './builder.js';

const stage = 'LOCAL ONLY — NOT TAPED OUT';
const english = en => en;
const operations = ['AND','OR','XOR','XNOR','NAND','NOR','CAP','MAJ','NOT'];

function makeDesign(inputs, target) {
  if (target === 'CAP') return {inputs, gates:compileConstruction('borrow-ripple').gates.map(({a,b})=>[a,b])};
  const gates = [];
  const nand = (a,b) => inputs + 1 + gates.push([a,b]);
  const inv = a => nand(a,a);
  const and = (a,b) => inv(nand(a,b));
  const or = (a,b) => nand(inv(a),inv(b));
  const xor = (a,b) => {
    const c = nand(a,b);
    return nand(nand(a,c),nand(b,c));
  };
  const pins = Array.from({length:inputs},(_,i)=>i+2);
  if (target === 'NOT') inv(2);
  else if (target === 'MAJ') nand(nand(2,3),nand(or(2,3),4));
  else if (target === 'NAND' && inputs === 2) nand(2,3);
  else {
    const combine = {AND:and, OR:or, XOR:xor, XNOR:xor, NAND:and, NOR:or}[target];
    const out = pins.reduce(combine);
    if (['XNOR','NOR','NAND'].includes(target)) inv(out);
  }
  return {inputs,gates};
}

export function examples(t=english) {
  const templates = [
    ['limit','CAP',168,t('Payment limit|Amount|Limit|Within limit|Above limit','付款上限|金额|上限|未超限|已超限','খরচের সীমা|পরিমাণ|সীমা|সীমার মধ্যে|সীমা অতিক্রম করেছে')],
    ['vote','AND',3,t('Voting eligibility|Registered|Voting open|Eligible|Ineligible','投票资格|已登记|开放投票|有资格|无资格','ভোটের যোগ্যতা|নিবন্ধিত|ভোট চলছে|যোগ্য|অযোগ্য')],
    ['reward','AND',5,t('Reward eligibility|Task complete|Entry valid|Within deadline|Qualifies|Does not qualify','奖励资格|任务完成|提交有效|按时提交|符合|不符合','পুরস্কারের যোগ্যতা|কাজ শেষ|বৈধ এন্ট্রি|সময়সীমার মধ্যে|যোগ্য|অযোগ্য')],
    ['entry','NOR',0,t('Access rule|Expired|Suspended|Access allowed|Access denied','访问规则|已过期|已暂停|可访问|拒绝访问','প্রবেশের নিয়ম|মেয়াদ শেষ|স্থগিত|প্রবেশযোগ্য|প্রবেশ নিষিদ্ধ')],
    ['quorum','MAJ',5,t('Council vote|Vote A|Vote B|Vote C|Majority reached|No majority','委员会投票|赞成票 A|赞成票 B|赞成票 C|达到多数|未达到多数','পরিষদের ভোট|ভোট ক|ভোট খ|ভোট গ|সংখ্যাগরিষ্ঠতা আছে|সংখ্যাগরিষ্ঠতা নেই')],
    ['game','XOR',1,t('Game round|Player A scored|Player B scored|Decisive round|Tie','游戏回合|玩家 A 得分|玩家 B 得分|分出胜负|平局','খেলার ফল|খেলোয়াড় ক স্কোর করেছে|খেলোয়াড় খ স্কোর করেছে|ফল নির্ধারিত|ড্র')],
    ['review','NAND',2,t('Review queue|Design reviewed|Tests passed|Needs review|Checks complete','审核队列|设计已审核|测试通过|需要审核|检查完成','পর্যালোচনা|নকশা পরীক্ষিত|পরীক্ষায় উত্তীর্ণ|পর্যালোচনা প্রয়োজন|যাচাই শেষ')],
    ['plan','OR',2,t('Subscription access|Trial active|Plan active|Active|Inactive','订阅权限|试用有效|订阅有效|有效|无效','সাবস্ক্রিপশন|ট্রায়াল সক্রিয়|প্ল্যান সক্রিয়|সক্রিয়|নিষ্ক্রিয়')],
    ['coupon','NOT',0,t('Coupon availability|Already redeemed|Available|Unavailable','优惠券|已使用|可用|不可用','কুপন|ব্যবহৃত|উপলভ্য|অনুপলভ্য')],
    ['sensor','XNOR',1,t('Sensor agreement|Sensor A high|Sensor B high|Signals agree|Mismatch','传感器一致性|传感器 A 高|传感器 B 高|一致|不一致','সেন্সর তুলনা|ক উচ্চ|খ উচ্চ|একই সংকেত|ভিন্ন সংকেত')]
  ].map(([id,target,sample,labels])=>{
    const [title,...rest]=labels.split('|');
    const [yes,no]=rest.splice(-2);
    return {id,target,title,sample,yes,no,labels:rest,design:makeDesign(target==='CAP'?8:rest.length,target)};
  });
  const lab = [];
  for (const target of ['XOR','AND','OR','NOR','NAND']) {
    for (const n of [4,6,8]) {
      const design=makeDesign(n,target);
      lab.push({...generic(design,target,1,t),id:target.toLowerCase()+'-'+n});
    }
  }
  return templates.concat(lab);
}

function generic(design,target,sample,t) {
  if (!operations.includes(target)) throw Error('Target');
  const clean=validateDesign(design);
  assess(clean,target);
  const labels=Array.from({length:clean.inputs},(_,i)=>String.fromCharCode(i+65));
  return {design:clean,target,sample,id:'custom',title:target+' · '+clean.inputs+t(' inputs',' 个输入',' ইনপুট'),labels,yes:'Y = 1',no:'Y = 0'};
}

// Reuse the same validated NAND designs and share links as App builder.
export function describeCircuit(input, t=english) {
  const text = input.normalize('NFKC').trim().toUpperCase()
    .replace(/[০-৯]/g, d=>String(d.charCodeAt(0)-0x9e6))
    .replace(/同或|异或|与非|或非|与门|或门|非门/g,
      word=>({同或:'XNOR',异或:'XOR',与非:'NAND',或非:'NOR',与门:'AND',或门:'OR',非门:'NOT'})[word]);
  const limit = text.match(/^(?:ALLOW UP TO|PAYMENT LIMIT|LIMIT|付款上限|上限|সীমা)\s*[:=]?\s*(\d{1,2})$/);
  if (limit && +limit[1]<=15) return '#apps?example=limit&sample='+(16*Number(limit[1])+8);
  if (/^(MAJORITY|MAJORITY VOTE|多数表决|সংখ্যাগরিষ্ঠতা)$/.test(text)) return '#apps?example=quorum';
  const rule = text.match(/^(?:(?:BUILD|CREATE|GENERATE|生成|创建|构建)\s*)?(?:([2-8])[\s-]*(?:INPUTS?|个?输入|ইনপুট)?\s*)?(AND|OR|NAND|NOR|XOR|XNOR|NOT)\s*(?:(?:LOGIC )?(?:GATE|CIRCUIT)|门|电路|গেট|সার্কিট)?(?:\s*তৈরি করুন)?[.!。]?$/);
  if (!rule) return null;
  const target=rule[2];
  if (target==='NOT' && rule[1]) return null;
  const count=target==='NOT'?1:Number(rule[1]||2);
  return appHash(generic(makeDesign(count,target),target,1,t));
}

export function appHash(app) {
  const query=new URLSearchParams({example:app.id,sample:String(app.sample)});
  if (app.id==='custom') query.set('design',JSON.stringify([app.target,app.design.inputs,app.design.gates]));
  return '#apps?'+query;
}

export function readApp(hash,t=english) {
  if (hash.length>2500 || !hash.startsWith('#apps?')) throw Error('Link');
  const q=new URLSearchParams(hash.slice(6)),id=q.get('example');
  let app;
  if(id==='custom'){
    const [target,inputs,gates]=JSON.parse(q.get('design'));
    app=generic({inputs,gates},target,0,t);
  } else app=examples(t).find(item=>item.id===id);
  if (!app) throw Error('Example');
  const sample=q.get('sample')??String(app.sample);
  if(!/^\d{1,3}$/.test(sample)||+sample>=2**app.design.inputs)throw Error('Input');
  return {...app,sample:+sample};
}

// Intentionally self-contained so exported pages can run without any network calls.
export function runApp(root,app) {
  const {design,labels,yes,no}=app;
  const fields=root.querySelector('.ca-fields'),result=root.querySelector('.ca-result');
  const numeric=design.inputs===8&&labels.length===2;
  const controls=labels.map((label,i)=>{
    const row=document.createElement('label'),input=document.createElement('input'),value=document.createElement('b');
    input.setAttribute('aria-label',label);
    value.setAttribute('aria-hidden','true');
    row.append(document.createTextNode(label),input,value);
    fields.append(row);
    input.type=numeric?'range':'checkbox';
    if(numeric){input.min='0';input.max='15';input.value=(app.sample>>(i*4))&15}
    else input.checked=!!((app.sample>>i)&1);
    input.oninput=refresh;
    return {input,value};
  });
  function refresh(){
    let sample=0;
    controls.forEach(({input,value},i)=>{
      const v=numeric?Number(input.value):Number(input.checked);
      value.textContent=v;
      sample|=v<<(numeric?4*i:i);
    });
    app.sample=sample;
    const bits=[0,1,...Array.from({length:design.inputs},(_,i)=>(sample>>i)&1)];
    for(const [a,b] of design.gates)bits.push(1-(bits[a]&bits[b]));
    const out=bits[bits.length-1];
    result.textContent=out?yes:no;
    result.dataset.bit=String(out);
  }
  refresh();
}

export function offlineApp(app,lang='en') {
  const json=JSON.stringify(app).replaceAll('<','\\u003c');
  const title=app.title.replaceAll('&','&amp;').replaceAll('<','&lt;');
  return `<!doctype html><html lang="${['zh','bn','en'].includes(lang)?lang:'en'}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>TapeMind · ${title}</title>
<style>body{font:16px/1.5 system-ui;color:#19262e;background:#f8fafa;margin:auto;max-width:34rem;padding:5%}small{color:#096963}h1{font-size:1.5rem}label{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #dde6e5}input{accent-color:#096963;min-width:0;width:45%;margin-left:auto}input[type=checkbox]{width:22px;height:22px}.ca-result{margin-top:20px;font-size:1.2rem;background:#19262e;color:white;border-radius:12px;padding:16px}</style>
<body><small>TapeMind · ${stage}</small><h1>${title}</h1><div class="ca-fields"></div><div class="ca-result" role="status"></div>
<script>(${runApp.toString()})(document.body,${json})</script></body></html>`;
}

export function embedApp(app,lang) {
  const html=offlineApp(app,lang).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return `<iframe title="TapeMind" width="100%" height="620" sandbox="allow-scripts" srcdoc="${html}"></iframe>`;
}

export function mountApps(container,t=english) {
  const lang=t('en','zh','bn');
  const library=examples(t);
  const build=(tag,parent,text,cls)=>{
    const el=document.createElement(tag);
    if(text) el.textContent=text;
    if(cls) el.className=cls;
    parent.append(el);
    return el;
  };
  build('h1',container,t('App builder','应用构建器','অ্যাপ নির্মাতা'));
  build('p',container,t('Try a rule, inspect its circuit or take the calculator offline. Changing an input only updates this page.','试用规则，检查电路或导出离线计算器。调整输入只会更新此页面。','নিয়ম পরীক্ষা করুন, সার্কিট দেখুন বা অফলাইনে চালান। ইনপুট বদলালে শুধু এই পৃষ্ঠার ফল বদলায়।'));
  const grid=build('div',container,null,'ca-grid');
  const left=build('article',grid),right=build('article',grid);
  const label=build('label',left,t('Choose an example','选择示例','উদাহরণ বাছুন'));
  const select=build('select',label);
  for(const [title,items] of [[t('Applications','应用','অ্যাপ'),library.slice(0,10)],[t('Logic examples','逻辑示例','লজিকের উদাহরণ'),library.slice(10)]]){
    const group=build('optgroup',select);
    group.label=title;
    for (const item of items)group.append(new Option(item.title,item.id));
  }
  const custom=new Option(t('Custom circuit','自定义电路','নিজের সার্কিট'),'custom');
  custom.disabled=true;
  select.append(custom);
  const own=build('button',left,t('Use current Builder circuit','使用当前编辑器电路','বর্তমান সার্কিট ব্যবহার করুন'));
  own.id='ca-own';own.disabled=true;
  const info=build('p',left);
  const inspect=build('button',left,t('Edit in Builder →','在编辑器中修改 →','সার্কিট সম্পাদনা করুন →'));
  build('small',right,stage);
  const name=build('h2',right);
  build('div',right,null,'ca-fields');
  build('div',right,null,'ca-result').setAttribute('role','status');
  const actions=build('div',right,null,'actions');
  const download=build('button',actions,t('Download HTML','下载 HTML','HTML ডাউনলোড'),'primary');
  const share=build('button',actions,t('Share link','分享链接','শেয়ার লিংক'));
  const embed=build('button',actions,t('Embed code','嵌入代码','এম্বেড কোড'));
  const status=build('p',right);
  status.setAttribute('role','status');
  const field=build('textarea',right);
  field.setAttribute('aria-label',t('Copy this text','复制此文本','লেখা কপি করুন'));
  field.readOnly=field.hidden=true;
  let app,current;
  function clear(){status.textContent='';field.hidden=true;field.value=''}
  function render(item) {
    clear();
    app=structuredClone(item);
    select.value=app.id;
    name.textContent=app.title;
    const a=assess(app.design,app.target);
    info.textContent=app.design.gates.length+' NAND · '+app.target+' · '+a.matched+'/'+a.total+' '+t('rows matched locally','行本地匹配','সারি মিলেছে');
    right.querySelector('.ca-fields').replaceChildren();
    runApp(right,app);
    embed.disabled=download.disabled=share.disabled=!!a.mismatches.length;
    if(a.mismatches.length)status.textContent=t('Resolve mismatches in Builder before exporting.','请先修正不匹配项再导出。','রপ্তানির আগে অমিল ঠিক করুন।');
  }
  right.addEventListener('input',()=>{if(!download.disabled)clear()});
  function sync() {
    if(!location.hash.startsWith('#apps?'))return;
    try {render(readApp(location.hash,t))}
    catch {
      render(library[0]);
      status.textContent=t('Invalid link. Showing the default example.','无效链接，显示默认示例。','লিংকটি ভুল। প্রথম উদাহরণ দেখানো হচ্ছে।');
    }
  }
  window.addEventListener('tm-design',({detail:d})=>{
    try{current=generic(d.design??d,d.target,d.sample??0,t);own.disabled=false}
    catch {own.disabled=true}
  });
  own.onclick=()=>render(current);
  select.onchange=()=>render(library.find(item=>item.id===select.value));
  inspect.onclick=()=>window.dispatchEvent(new CustomEvent('tm-load',{detail:{...structuredClone(app.design),sample:app.sample,target:app.target}}));
  download.onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([offlineApp(app,lang)],{type:'text/html;charset=utf-8'}));
    a.download='tapemind-'+app.id+'.html';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  function show(text,note){
    field.hidden=false;
    field.value=text;
    field.select();
    status.textContent=note;
  }
  share.onclick=()=>show(location.origin+location.pathname+'?lang='+lang+appHash(app),
    t('Copy the link. It includes this circuit and its inputs.','复制链接，包含电路及输入。','লিংক কপি করুন। এতে সার্কিট ও ইনপুট আছে।'));
  embed.onclick=()=>show(embedApp(app,lang),
    t('Copy this sandboxed iframe into an HTML page that permits scripts in frames.','复制到允许框架脚本的 HTML 页面。','ফ্রেমে স্ক্রিপ্ট চালাতে পারে এমন HTML পৃষ্ঠায় এই কোড বসান।'));
  window.addEventListener('hashchange',sync);
  render(library[0]);sync();
}
