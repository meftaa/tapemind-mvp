import {cloudUser} from './cloud.js';
import {assess,validateDesign} from './builder.js';
import {extendInputs,reviewChip} from './parallel-core.js';

const guestKey='tm.parallel.guest.v1';
const capacity=20;
const label=s=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'').trim();

// Keep account records out of localStorage. Always recalculate stored results
// from validated circuits and input data before displaying or opening a test.
function cleanReview(record){
  const {name,chipName,width,target,scenario,samples}=record;
  const valid=(s,n)=>typeof s==='string'&&label(s)&&label(s)===s&&s.length<=n;
  if(!valid(name,80)||!valid(chipName,160))throw Error('name');
  const design=validateDesign(record.design);
  if(target!==null)assess(design,target);
  const detail=extendInputs({design,target},width);
  const {type,index,value}=scenario;
  const test=type==='multi'?{type,values:scenario.values}:type==='compare'?
    {type,design:validateDesign(scenario.design)}:{type,index,value:type==='flip'?0:value};
  if(samples!==null&&!Array.isArray(samples))throw Error('samples');
  const {changed,total}=reviewChip(detail,test,samples);
  return {name,chipName,width,design,target,scenario:test,samples,changed,total};
}

function readList(data){
  const {revision,reviews}=data;
  if(revision!==null&&typeof revision!=='string')throw Error('revision');
  if(!Array.isArray(reviews)||reviews.length>capacity)throw Error('records');
  const ids=new Set();
  return {revision,reviews:reviews.map(item=>{
    const {id,date}=item;
    if(typeof id!=='string'||!id||ids.has(id)||typeof date!=='string'||!Number.isFinite(Date.parse(date)))throw Error('record');
    ids.add(id);
    return {...cleanReview(item),id,date};
  })};
}

async function readOrWrite(state,change){
  if(state.user){
    const result=await fetch('/api/account/reviews',{
      method:change?'PUT':'GET',mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'X-TapeMind-User':state.user,'Content-Type':'application/json'},
      signal:AbortSignal.any([state.controller.signal,AbortSignal.timeout(15000)]),
      body:change&&JSON.stringify({revision:state.list.revision,...change})
    });
    if(!result.ok)throw Object.assign(Error('account'),{status:result.status});
    return readList(await result.json());
  }
  const raw=localStorage.getItem(guestKey);
  if(!change){
    state.raw=raw;
    return readList(raw===null?{revision:null,reviews:[]}:JSON.parse(raw));
  }
  if(raw!==state.raw)throw Object.assign(Error('conflict'),{status:409});
  const {reviews}=state.list;
  const next=change.review?
    [{...cleanReview(change.review),date:new Date().toISOString(),id:crypto.randomUUID()},...reviews]:
    reviews.filter(r=>r.id!==change.deleteId);
  const list={revision:null,reviews:next};
  const encoded=JSON.stringify(list);
  localStorage.setItem(guestKey,encoded);
  state.raw=encoded;
  return list;
}

export function mountLibrary(dialog,t,ico,modeLabels,restore){
  const saved=t('Saved tests','已存测试','সংরক্ষিত পরীক্ষা');
  const remove=t('Delete','删除','মুছুন');
  const open=t('Open','打开','খুলুন');
  const limit=t('20 tests saved. Delete one to make room.','已保存 20 个测试。请先删除一个。','২০টি পরীক্ষা আছে। নতুনটি রাখতে একটি মুছুন।');
  dialog.setAttribute('aria-labelledby','pr-library-title');
  dialog.innerHTML=`
    <div class="pr-head"><h2 id="pr-library-title">${saved}</h2>
      <button id="pr-library-close" aria-label="${t('Close','关闭','বন্ধ করুন')}" autofocus>${ico('close')}</button>
    </div>
    <div id="pr-library-scope"></div>
    <p>${t('Saves the chip, settings and active test rows. Opening a test replaces the current test.','保存芯片、设置和当前测试数据。打开测试将替换当前测试。','চিপ, সেটিংস ও ব্যবহৃত সারি সংরক্ষণ হবে। কোনো পরীক্ষা খুললে বর্তমান পরীক্ষাটি বদলে যাবে।')}</p>
    <form id="pr-library-form">
      <label>${t('Test name','测试名称','পরীক্ষার নাম')}<input id="pr-library-name" autocomplete="off" maxlength="80" required></label>
      <button id="pr-library-save" class="pr-strong">${ico('save')}${t('Save test','保存测试','সংরক্ষণ')}</button>
    </form>
    <div class="pr-head"><span role="status" id="pr-library-note"></span>
      <button id="pr-library-retry" hidden>${t('Refresh','刷新','রিফ্রেশ')}</button></div>
    <div id="pr-library-list"></div>`;
  const $=name=>dialog.querySelector('#pr-library-'+name);
  const add=(parent,tag,text)=>{
    const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
  };
  const summary=({width,scenario})=>{
    const {type,values,index,value}=scenario;
    const letter=i=>String.fromCharCode(65+i);
    const pins=type==='multi'?values.flatMap((v,i)=>v===null?[]:[letter(i)+'='+v]).join(', '):
      type==='compare'?'':type==='gate'?'G'+(index+1)+'='+value:letter(index)+(type==='pin'?'='+value:'');
    return (width===1?'A':'A–'+letter(width-1))+' · '+(type==='multi'&&pins?pins:modeLabels[type]+(pins?' · '+pins:''));
  };
  let state;
  const current=s=>state===s&&dialog.open&&s.user===cloudUser();
  function clear(){
    state?.controller.abort();
    state=null;
    $('list').replaceChildren();$('scope').replaceChildren();
    $('name').value=$('note').textContent='';
  }
  function close(){
    clear();dialog.close();
  }
  $('close').onclick=close;
  dialog.onclose=()=>{if(!dialog.open)clear()};
  function render(s){
    $('list').replaceChildren();
    for(const record of s.list.reviews){
      const card=add($('list'),'div','');
      const detail=add(card,'div','');
      add(detail,'strong',record.name);
      add(detail,'p',record.chipName+' · '+summary(record));
      const impact=record.changed+'/'+record.total;
      add(detail,'small',t(impact+' changed',impact+' 个改变',impact+' বদলেছে')+' · '+
        new Date(record.date).toLocaleString(document.documentElement.dataset.locale,{dateStyle:'medium',timeStyle:'short'}));
      const actions=add(card,'div','');actions.className='pr-flex';
      const show=add(actions,'button',open),del=add(actions,'button',remove);
      show.setAttribute('aria-label',open+' · '+record.name);
      del.setAttribute('aria-label',remove+' · '+record.name);
      show.onclick=()=>{
        if(!current(s)||s.busy)return;
        close();
        restore(record);
      };
      del.onclick=()=>{
        if(!current(s)||s.busy)return;
        if(confirm(t('Delete this saved test?','删除此测试？','এই পরীক্ষাটি মুছবেন?')+' '+record.name))refresh(s,{deleteId:record.id});
      };
    }
    if(!s.list.reviews.length)add($('list'),'p',t('No tests saved yet.','暂无已保存的测试。','এখনও কোনো পরীক্ষা সংরক্ষিত নেই।'));
  }
  async function refresh(s,change){
    if(!current(s)||s.busy)return;
    s.busy=true;
    $('list').inert=true;
    $('save').disabled=true;
    $('retry').hidden=true;
    $('note').textContent=change?t('Saving…','正在保存…','সংরক্ষণ হচ্ছে…'):t('Loading…','加载中…','লোড হচ্ছে…');
    try{
      const list=await readOrWrite(s,change);
      if(!current(s))return;
      s.list=list;
      render(s);
      const full=list.reviews.length>=capacity;
      $('save').disabled=full;
      $('list').inert=false;
      const status=change?.review?t('Saved','已保存','সংরক্ষিত'):change?t('Deleted','已删除','মুছে ফেলা হয়েছে'):'';
      $('note').textContent=[status,full?limit:list.reviews.length+' / '+capacity].filter(Boolean).join(' · ');
      if(change)dialog.scrollTop=0;
    }catch(e){
      if(!current(s))return;
      $('retry').hidden=false;
      $('note').textContent=e.status===409?t('Tests changed elsewhere. Refresh before saving.','测试已更改。请先刷新。','অন্য কোথাও পরিবর্তন হয়েছে। আগে রিফ্রেশ করুন।'):
        [401,403].includes(e.status)?t('Sign in again to access your tests.','请重新登录以查看测试。','আবার সাইন ইন করুন।'):
        e.status===422?limit:s.user?t('Could not sync tests. Refresh to check your saved tests.','同步失败，请刷新查看已存测试。','সিঙ্ক করা যায়নি। পরীক্ষা দেখতে রিফ্রেশ করুন।'):
        t('Browser storage unavailable. Export a report to keep your results.','浏览器存储不可用。请导出报告保留结果。','ব্রাউজারে রাখা যায়নি। ফলাফল রাখতে রিপোর্ট ডাউনলোড করুন।');
    }finally{if(current(s))s.busy=false}
  }
  $('retry').onclick=()=>refresh(state);
  $('form').onsubmit=e=>{
    e.preventDefault();
    const name=label($('name').value);
    $('name').value=name;
    if(!name){$('name').focus();return}
    if(!state?.list||$('save').disabled)return;
    refresh(state,{review:{...state.test,name}});
  };
  function show(test){
    const user=cloudUser();
    test.chipName=label(test.chipName)||t('Chip','芯片','চিপ');
    state={test,user,controller:new AbortController()};
    $('name').value=(test.chipName+' · '+summary(test)).slice(0,80);
    $('scope').innerHTML=user?ico('cloud')+t('Private · Your account','私密 · 你的账户','ব্যক্তিগত · আপনার অ্যাকাউন্ট'):
      ico('projects')+t('Guest · This browser only','访客 · 仅此浏览器','অতিথি · শুধু এই ব্রাউজার');
    dialog.showModal();dialog.scrollTop=0;
    refresh(state);
  }
  return {show,close};
}
