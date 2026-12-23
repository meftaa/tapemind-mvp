import {assess} from './builder.js';
const key='tm.projects.v3';
export function snapshot(detail){
  const {design,target,sample}=detail;
  const r=assess(design,target);
  if(!Number.isInteger(sample)||sample<0||sample>=r.total)throw Error('Invalid row');
  return {design:r.design,target,sample,stage:r.stage};
}
export function mountProjects(root,t){
  const make=(parent,tag,label='',cls='')=>{
    const n=document.createElement(tag); n.textContent=label;n.className=cls;parent.append(n);return n;
  };
  const btn=(p,l,fn)=>{const b=make(p,'button',l);b.type='button';b.onclick=fn;return b};
  const title=t('My projects','我的项目','আমার প্রকল্প');
  make(root,'h1',title);
  make(root,'p',t('Saved in this browser. Save another version under the same name or choose a new name to fork.','保存在浏览器中。同名保存新版本，更名创建副本。','এই ব্রাউজারে থাকে। একই নামে নতুন সংস্করণ বা আলাদা নামে কপি রাখুন।'));
  const toolbar=make(root,'article','','tm-project-tools');
  const name=make(toolbar,'input');
  name.placeholder=t('Project name','项目名称','প্রকল্পের নাম');name.maxLength=56;name.setAttribute('aria-label',name.placeholder);
  let current,raw,records=[];
  const note=make(root,'p'); note.role='status';
  const error=t('Storage unavailable or changed. Export your design before reloading.','存储不可用或已更改，请先导出。','সংরক্ষণ সম্ভব নয়। আগে ডিজাইন ডাউনলোড করুন।');
  try{
    raw=localStorage.getItem(key);
    const data=JSON.parse(raw??'[]');
    if(!Array.isArray(data)||data.length>100)throw Error();
    records=data.map(r=>{
      if(typeof r.name!=='string'||!Number.isSafeInteger(r.version)||typeof r.date!=='string')throw Error();
      return {...snapshot(r),name:r.name,date:r.date,version:r.version,favorite:!!r.favorite};
    });
  }catch{raw=undefined;note.textContent=error}
  function write(next){
    try{
      if(raw===undefined||localStorage.getItem(key)!==raw)throw Error();
      const encoded=JSON.stringify(next);
      localStorage.setItem(key,encoded);raw=encoded;records=next;render();return true;
    }catch{note.textContent=error;return false}
  }
  const save=btn(toolbar,t('Save builder version','保存构建版本','সংরক্ষণ করুন'),()=>{
    if(!current)return;
    const label=name.value.trim();
    if(!label){name.focus();note.textContent=name.placeholder;return}
    if(records.length>=100){note.textContent=t('100 versions saved. Export and remove an old version first.','已达100个版本。请先删除旧版本。','পুরোনো সংস্করণ সরান।');return}
    const version=1+Math.max(0,...records.filter(r=>r.name===label).map(r=>r.version));
    if(write([{...current,name:label,version,date:new Date().toISOString(),favorite:false},...records]))
      note.textContent=label+' · v'+version+' ✓';
  });
  save.disabled=true;save.className='primary';
  const summary=make(toolbar,'small');
  const filter=make(root,'input');filter.type='search';filter.placeholder=t('Search projects','搜索项目','খুঁজুন');filter.setAttribute('aria-label',filter.placeholder);
  const list=make(root,'div','','tm-project-list');
  filter.oninput=render;
  function render(){
    list.replaceChildren();
    for(const r of [...records].sort((a,b)=>Number(b.favorite)-Number(a.favorite))){
      if(!r.name.toLowerCase().includes(filter.value.toLowerCase()))continue;
      const card=make(list,'article');
      make(card,'h2',r.name+' · v'+r.version);
      make(card,'p',r.target+' · '+r.design.gates.length+' NAND · '+new Date(r.date).toLocaleString());
      const row=make(card,'div','','actions');
      btn(row,t('Open in builder','打开设计','খুলুন'),()=>{
        name.value=r.name;
        window.dispatchEvent(new CustomEvent('tm-load',{detail:{...r.design,target:r.target,sample:r.sample}}));
      });
      const star=btn(row,r.favorite?'★':'☆',()=>write(records.map(x=>x===r?{...x,favorite:!x.favorite}:x)));
      star.setAttribute('aria-label',t('Favorite','收藏','প্রিয়'));star.setAttribute('aria-pressed',String(r.favorite));
      btn(row,t('Delete version','删除版本','সংস্করণ মুছুন'),()=>{
        if(confirm(t('Delete this version?','删除此版本？','এই সংস্করণ মুছবেন?')+' '+r.name+' v'+r.version))write(records.filter(x=>x!==r))
      });
    }
    if(!list.children.length)make(list,'p',t('No matching projects. Open the builder to start.','暂无项目，请打开构建器。','প্রকল্প নেই। বিল্ডার খুলুন।'));
  }
  render();
  let shortcuts;
  window.addEventListener('tm-design',({detail})=>{
    if(!shortcuts){
      shortcuts=make(document.getElementById('builder'),'div','','tm-shortcuts');
      document.querySelector('#builder h1')?.after(shortcuts);
      for(const [id,label] of [['projects',t('Save project','保存项目','সংরক্ষণ')],['passport',t('Check passport','检查护照','যাচাই')],['apps',t('Build an app','构建应用','অ্যাপ তৈরি')]]){
        const a=make(shortcuts,'a',label+' ↗');a.href='#'+id;
        if(id==='apps')a.onclick=()=>document.getElementById('ca-own')?.click();
      }
    }
    try{current=snapshot(detail);save.disabled=false;summary.textContent=current.target+' · '+current.design.gates.length+' NAND · '+current.stage}
    catch{current=null;save.disabled=true;summary.textContent='—'}
  });
}
