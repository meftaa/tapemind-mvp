import {initialDraft} from './builder.js';
import {cleanWorkspace} from './workspace.js';

let active;
export const workspace=()=>active?.data;
export const cloudUser=()=>active?.id;
export const cloudStatus=()=>active?.status;
const notify=()=>window.dispatchEvent(new Event('tm-workspace'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function status(s,value){
  if(s!==active)return;
  s.status=value;
  s.onStatus(value);
  window.dispatchEvent(new Event('tm-cloud-status'));
}

async function request(s,body){
  const response=await fetch('/api/account/workspace',{
    credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
    method:body?'PUT':'GET',headers:{'X-TapeMind-User':s.id,'Content-Type':'application/json'},
    body:body&&JSON.stringify(body)
  });
  if(!response.ok)throw Error(String(response.status));
  const {revision,workspace}=await response.json();
  if(revision!==null&&typeof revision!=='string')throw Error('revision');
  return {revision,workspace:cleanWorkspace(workspace)};
}

// Retain unsent edits only in this account's namespace. Never write an account to guest storage.
function pending(s){
  try{
    if(localStorage.getItem(s.key)!==s.raw)return;
    if(s.dirty){
      const value=JSON.stringify({revision:s.revision,workspace:s.data});
      localStorage.setItem(s.key,value);
      s.raw=value;
    }else{
      localStorage.removeItem(s.key);
      s.raw=null;
    }
  }catch{/* A disabled local cache does not prevent server saves. */}
}

function schedule(s,delay=850){
  clearTimeout(s.timer);
  if(s!==active||s.busy||s.status==='conflict')return;
  s.timer=setTimeout(()=>sync(s),delay);
}

async function sync(s,choice){
  if(s!==active||s.busy||(!choice&&s.status==='conflict'))return;
  s.busy=true;
  const initial=s.data;
  try{
    if(!s.loaded||choice||!s.dirty){
      const remote=await request(s);
      if(s!==active)return;
      if(same(remote.workspace,s.data))s.dirty=false;
      if(s.dirty&&remote.revision!==s.revision&&!choice){
        s.conflictingRevision=remote.revision;
        return status(s,'conflict');
      }
      if(choice&&(initial!==s.data||s.conflictingRevision!==remote.revision)){
        s.conflictingRevision=remote.revision;
        return status(s,'conflict');
      }
      s.loaded=true;
      s.revision=remote.revision;
      if(!s.dirty||choice==='cloud'){
        const changed=!same(s.data,remote.workspace);
        s.data=remote.workspace;
        s.dirty=false;
        pending(s);
        if(changed)notify();
        return status(s,s.revision?'saved':'empty');
      }
    }
    status(s,'saving');
    const sending=s.data;
    const result=await request(s,{revision:s.revision,workspace:sending});
    if(s!==active)return;
    s.revision=result.revision;
    s.dirty=sending!==s.data;
    pending(s);
    status(s,s.dirty?'saving':'saved');
  }catch(error){
    if(s!==active)return;
    if(error.message==='409'){
      s.loaded=false; // Refresh to distinguish a lost acknowledgement from a real conflict.
      status(s,'loading');
    }else status(s,'offline');
  }finally{
    s.busy=false;
    if(s.status==='offline')schedule(s,30000);
    else if(s.dirty)schedule(s);
  }
}

export function editWorkspace(change){
  const s=active;
  if(!s)throw Error('session');
  const next={...s.data,...change};
  if(same(next,s.data))return;
  s.data=next;
  s.dirty=true;
  pending(s);
  if(s.status!=='conflict'){
    status(s,'saving');
    schedule(s);
  }
}

export function startCloud(user,onStatus){
  active?.stop();
  const s={id:user.id,key:'tm.pending.v1.'+user.id,data:{draft:null,projects:[]},revision:null,onStatus};
  try{
    s.raw=localStorage.getItem(s.key);
    if(s.raw){
      const saved=JSON.parse(s.raw);
      s.data=cleanWorkspace(saved.workspace);
      s.revision=saved.revision;
      s.dirty=true;
    }
  }catch{s.raw=undefined}
  const resume=()=>schedule(s,0);
  const visibility=()=>{if(!document.hidden||s.dirty)resume()};
  s.stop=()=>{
    if(active!==s)return;
    clearTimeout(s.timer);
    window.removeEventListener('online',resume);
    document.removeEventListener('visibilitychange',visibility);
    active=null;
    notify();
  };
  active=s;
  window.addEventListener('online',resume);
  document.addEventListener('visibilitychange',visibility);
  status(s,'loading');
  notify();
  sync(s);
  return s.stop;
}

export async function resolveConflict(choice){
  if(active?.status!=='conflict'||!['cloud','local'].includes(choice))throw Error('conflict');
  await sync(active,choice);
}

function guest(){
  const data=cleanWorkspace({
    draft:JSON.parse(localStorage.getItem('tm.builder.draft.v1')||'null'),
    projects:JSON.parse(localStorage.getItem('tm.projects.v3')||'[]')
  });
  if(same(data.draft,initialDraft()))data.draft=null;
  return data;
}
export function hasGuest(){
  try{const {draft,projects}=guest();return !!(draft||projects.length)}catch{return false}
}

// Import copies as named versions, keeping both the guest originals and account draft intact.
export async function importGuest(){
  if(!active?.loaded||active.status==='conflict')throw Error('unavailable');
  const {draft,projects}=guest();
  const all=[...active.data.projects];
  const count=all.length;
  if(draft)projects.push({...draft,name:'Guest · '+draft.target,date:new Date().toISOString(),favorite:false});
  for(const item of projects){
    const matches=all.filter(r=>r.name===item.name);
    if(matches.some(r=>same(r.design,item.design)&&r.target===item.target&&r.sample===item.sample&&same(r.pos,item.pos)))continue;
    if(all.length>=100)throw Error('full');
    all.push({...item,version:1+Math.max(0,...matches.map(r=>r.version))});
  }
  if(all.length>count){
    editWorkspace({projects:all});
    window.dispatchEvent(new Event('tm-projects-imported'));
  }
  return all.length-count;
}
