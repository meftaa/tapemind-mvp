import {initialDraft} from './builder.js';
import {snapshot} from './workspace.js';
export {snapshot};
import {workspace, editWorkspace, cloudStatus} from './cloud.js';
import {boardModel} from './board.js';
const key='tm.projects.v3';
const draftKey='tm.builder.draft.v1';
function thumbnail(parent,{design,sample}){
  // Reuse the board's layered layout so even a heavily panned draft fits.
  const values=[0,1],names=['0','1'],levels=[0,0];
  for(let i=0;i<design.inputs;i++){
    values.push((sample>>i)&1);
    names.push(String.fromCharCode(65+i));
    levels.push(0);
  }
  for(const [a,b] of design.gates){
    values.push(1-(values[a]&values[b]));
    levels.push(1+Math.max(levels[a],levels[b]));
    names.push('G'+(names.length-design.inputs-1));
  }
  const {nodes,wires,width,height}=boardModel(design,values,names,levels);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  svg.innerHTML=wires.map(({points,value})=>
    `<polyline points="${points.join(' ')}" fill="none" stroke="${value?'#4cf2b6':'#488b80'}" stroke-width="5" stroke-linejoin="round"/>`
  ).join('')+nodes.map(({x,y,label,value,type})=>
    `<g transform="translate(${x} ${y})" fill="#102c29" stroke="${value?'#50efb5':'#588c87'}" stroke-width="3">
      ${type==='gate'?'<path d="M-48 -32 H9 A32 32 0 0 1 9 32 H-48 Z"/><circle cx="48" r="7"/>':'<rect x="-44" y="-30" width="88" height="60" rx="16"/>'}
      <text y="9" text-anchor="middle" font-size="27" font-weight="600" fill="#e3fff5" stroke="none">${label}</text>
    </g>`
  ).join('');
  parent.replaceChildren(svg);
}

export function mountProjects(root,t){
  const make=(parent,tag,label='',cls='')=>{
    const n=document.createElement(tag); n.textContent=label;n.className=cls;parent.append(n);return n;
  };
  const btn=(p,l,fn)=>{const b=make(p,'button',l);b.type='button';b.onclick=fn;return b};
  const title=t('My projects','我的项目','আমার প্রকল্প');
  make(root,'h1',title);
  const description=make(root,'p',t('Builder keeps one draft in this browser. Save a named version before switching circuits.','编辑器在此浏览器中保留一份草稿。切换电路前请先保存命名版本。','ব্রাউজারে একটি খসড়া থাকে। সার্কিট বদলানোর আগে নাম দিয়ে সংস্করণ সংরক্ষণ করুন।'));
  const guestDescription=description.textContent;
  const toolbar=make(root,'article','','tm-project-tools');
  const preview=make(toolbar,'a','','tm-thumbnail');
  preview.href='#builder';
  preview.setAttribute('aria-label',t('Open draft','打开草稿','খসড়া খুলুন'));
  const draft=make(toolbar,'div','','tm-project-draft');
  const titleRow=make(draft,'div','','tm-project-title');
  make(titleRow,'h2',t('Builder draft','编辑器草稿','বিল্ডারের খসড়া'));
  const status=make(titleRow,'span','','tm-project-state');
  const summary=make(draft,'p');
  const fields=make(draft,'div','','tm-project-fields');
  const name=make(fields,'input');
  name.placeholder=t('Project name','项目名称','প্রকল্পের নাম');name.maxLength=56;name.setAttribute('aria-label',name.placeholder);
  let current,raw,records=[];
  const note=make(root,'p'); note.role='status';
  const error=t('Storage unavailable or changed. Export your design before reloading.','存储不可用或已更改，请先导出。','সংরক্ষণ সম্ভব নয়। আগে ডিজাইন ডাউনলোড করুন।');
  function readRecords(){
    if(workspace()){
      records=workspace().projects;
      description.textContent=t('Your draft and named versions sync to your account.','草稿和命名版本将同步到你的账户。','আপনার খসড়া ও সংস্করণ অ্যাকাউন্টে সিঙ্ক হয়।');
      return;
    }
    description.textContent=guestDescription;
    records=[];
    try{
      raw=localStorage.getItem(key);
      const data=JSON.parse(raw??'[]');
      if(!Array.isArray(data)||data.length>100)throw Error();
      records=data.map(r=>{
        if(typeof r.name!=='string'||!Number.isSafeInteger(r.version)||typeof r.date!=='string')throw Error();
        return {...snapshot(r),name:r.name,date:r.date,version:r.version,favorite:!!r.favorite};
      });
    }catch{raw=undefined;note.textContent=error}
  }
  readRecords();
  function write(next){
    if(workspace()){
      editWorkspace({projects:next});
      records=next;
      render();
      return true;
    }
    try{
      if(raw===undefined||localStorage.getItem(key)!==raw)throw Error();
      const encoded=JSON.stringify(next);
      localStorage.setItem(key,encoded);raw=encoded;records=next;render();return true;
    }catch{note.textContent=error;return false}
  }
  const save=btn(fields,t('Save builder version','保存构建版本','সংরক্ষণ করুন'),()=>{
    if(!current)return;
    const label=name.value.trim();
    if(!label){name.focus();note.textContent=name.placeholder;return}
    if(records.length>=100){note.textContent=t('100 versions saved. Export and remove an old version first.','已达100个版本。请先删除旧版本。','পুরোনো সংস্করণ সরান।');return}
    const version=1+Math.max(0,...records.filter(r=>r.name===label).map(r=>r.version));
    if(write([{...current,name:label,version,date:new Date().toISOString(),favorite:false},...records]))
      note.textContent=label+' · v'+version+' ✓';
  });
  save.disabled=true;save.className='primary';
  // Reviews use snapshots and never load a saved version over the current draft.
  root.reviewVersions=()=>records.slice();
  const versions=make(root,'div','','tm-project-title');
  make(versions,'h2',t('Saved versions','已保存版本','সংরক্ষিত সংস্করণ'));
  const filter=make(versions,'input');filter.type='search';filter.placeholder=t('Search projects','搜索项目','খুঁজুন');filter.setAttribute('aria-label',filter.placeholder);
  const list=make(root,'div','','tm-project-list');
  filter.oninput=render;
  function render(){
    list.replaceChildren();
    for(const r of [...records].sort((a,b)=>Number(b.favorite)-Number(a.favorite))){
      if(!r.name.toLowerCase().includes(filter.value.toLowerCase()))continue;
      const card=make(list,'article');
      thumbnail(make(card,'div','','tm-thumbnail'),r);
      make(card,'h2',r.name+' · v'+r.version);
      make(card,'p',r.target+' · '+r.design.gates.length+' NAND · '+new Date(r.date).toLocaleString());
      const row=make(card,'div','','actions');
      btn(row,t('Open in builder','打开设计','খুলুন'),()=>{
        name.value=r.name;
        window.dispatchEvent(new CustomEvent('tm-load',{detail:{...r.design,target:r.target,sample:r.sample,pos:r.pos}}));
      });
      btn(row,t('Review chip','芯片推演','চিপ যাচাই'),()=>{
        window.dispatchEvent(new CustomEvent('tm-review',{detail:r}));
      });
      const star=btn(row,r.favorite?'★':'☆',()=>write(records.map(x=>x===r?{...x,favorite:!x.favorite}:x)));
      star.setAttribute('aria-label',t('Favorite','收藏','প্রিয়'));star.setAttribute('aria-pressed',String(r.favorite));
      btn(row,t('Delete version','删除版本','সংস্করণ মুছুন'),()=>{
        if(confirm(t('Delete this version?','删除此版本？','এই সংস্করণ মুছবেন?')+' '+r.name+' v'+r.version))write(records.filter(x=>x!==r))
      });
    }
    if(!list.children.length)make(list,'p',filter.value?
      t('No matching versions.','没有匹配版本。','কোনো সংস্করণ মেলেনি।'):
      t('Name your draft above to save its first version.','为上方草稿命名以保存第一个版本。','প্রথম সংস্করণ সংরক্ষণ করতে খসড়ার নাম দিন।'));
  }
  render();
  let shortcuts,stored,restoring=false;
  function cloudState(){
    const states={
      loading:t('Loading…','加载中…','লোড হচ্ছে…'),
      empty:t('Cloud ready','云端已就绪','ক্লাউড প্রস্তুত'),
      saving:t('Saving…','保存中…','সংরক্ষণ হচ্ছে…'),
      saved:t('Cloud saved','已保存到云端','ক্লাউডে সংরক্ষিত'),
      offline:t('Not synced · Retry pending','未同步 · 等待重试','সিঙ্ক হয়নি · পুনরায় চেষ্টা হবে'),
      conflict:t('Sync conflict · Check profile','同步冲突 · 请查看个人资料','সিঙ্ক সমস্যা · প্রোফাইল দেখুন')
    };
    const value=cloudStatus();
    if(value)showState(['offline','conflict'].includes(value)?'error':value,states[value]);
  }
  window.addEventListener('tm-cloud-status',cloudState);
  window.addEventListener('tm-projects-imported',()=>{readRecords();render()});
  window.addEventListener('tm-workspace',()=>{
    name.value=filter.value=note.textContent='';
    readRecords();
    render();
    if(shortcuts)try{restoreScope()}catch{unavailable()}
  });
  function restoreScope(){
    let source;
    if(workspace())source=workspace().draft;
    else{
      stored=localStorage.getItem(draftKey);
      source=stored&&snapshot(JSON.parse(stored));
    }
    const {design,target,sample,pos}=source??initialDraft();
    restoring=true;
    try{window.dispatchEvent(new CustomEvent('tm-restore',{detail:{...design,target,sample,pos}}))}
    finally{restoring=false}
  }
  function showState(state,message){
    for(const el of [status,document.getElementById('b-draft')]){
      if(!el)continue;
      el.dataset.state=state;
      el.textContent=message;
    }
  }
  function unavailable(){
    showState('error',t('Draft not saved · Export JSON','草稿未保存 · 请导出 JSON','খসড়া সংরক্ষিত নয় · JSON ডাউনলোড করুন'));
  }
  function conflict(){
    showState('error',t('Draft changed in another tab · Save a version','其他标签页已修改草稿 · 请保存版本','অন্য ট্যাবে খসড়া বদলেছে · সংস্করণ সংরক্ষণ করুন'));
  }
  window.addEventListener('storage',event=>{
    if(!workspace()&&(event.key===draftKey||event.key===null)&&event.newValue!==stored)conflict();
  });
  function autosave(first){
    try{
      if(workspace()){
        if(first&&workspace().draft)queueMicrotask(restoreScope);
        else if(!first&&!restoring)editWorkspace({draft:current});
        cloudState();
        return;
      }
      if(first){
        stored=localStorage.getItem(draftKey);
        if(stored!==null){
          snapshot(JSON.parse(stored));
          // Let the default design finish notifying all tools before restoring.
          // Unlike tm-load, this event keeps the requested page active.
          queueMicrotask(()=>{
            try{restoreScope()}catch{unavailable()}
          });
          return;
        }
      }
      if(localStorage.getItem(draftKey)!==stored)return conflict();
      if(restoring){
        showState('restored',t('Draft restored','已恢复草稿','খসড়া ফিরেছে'));
        return;
      }
      const encoded=JSON.stringify(current);
      if(encoded!==stored)localStorage.setItem(draftKey,encoded);
      stored=encoded;
      showState('saved',t('Draft saved','草稿已保存','খসড়া সংরক্ষিত'));
    }catch{unavailable()}
  }
  window.addEventListener('tm-design',({detail})=>{
    const first=!shortcuts;
    if(first){
      shortcuts=make(document.getElementById('builder'),'div','','tm-shortcuts');
      document.querySelector('#builder h1')?.after(shortcuts);
      for(const [id,label] of [['projects',t('Save version…','保存版本…','সংস্করণ রাখুন…')],['passport',t('Check passport','检查护照','যাচাই')],['apps',t('Build an app','构建应用','অ্যাপ তৈরি')]]){
        const a=make(shortcuts,'a',label);a.href='#'+id;
        if(id==='apps')a.onclick=()=>document.getElementById('ca-own')?.click();
      }
    }
    try{
      current=snapshot(detail);
      save.disabled=false;
      summary.textContent=current.target+' · '+current.design.gates.length+' NAND · '+current.stage;
      autosave(first);
      thumbnail(preview,current);
    }catch{current=null;save.disabled=true;summary.textContent='—';unavailable()}
  });
}
