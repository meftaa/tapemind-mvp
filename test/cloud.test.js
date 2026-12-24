import {initialDraft} from '../src/web/builder.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {accountHandler} from '../netlify/lib/account.mjs';
import {trustedOrigin} from '../netlify/lib/session.mjs';
import {snapshot} from '../src/web/projects.js';
import {startCloud,editWorkspace,workspace,cloudStatus,hasGuest,importGuest,resolveConflict} from '../src/web/cloud.js';

const origin='https://tapemind.xyz';
const draft=snapshot({design:{inputs:2,gates:[[2,3]]},target:'NAND',sample:2});
const empty={revision:null,workspace:{draft:null,projects:[]}};
function fixture(){
  const rows=new Map();
  const blobs={
    get:key=>rows.get(key)?.data??null,
    getWithMetadata:key=>rows.get(key)??null,
    setJSON(key,data,condition){
      if(condition&&(condition.onlyIfNew?rows.has(key):rows.get(key)?.etag!==condition.onlyIfMatch))return {modified:false};
      rows.set(key,{data,etag:crypto.randomUUID()});
      return {modified:true};
    }
  };
  return (id,path,body,headers={})=>{
    const handler=accountHandler(()=>id?{id}:null,trustedOrigin,()=>blobs);
    return handler(new Request(origin+'/api/account/'+path,{method:body?'PUT':'GET',headers:{
      'X-TapeMind-User':id??'','Content-Type':'application/json',origin,...headers
    },body:body&&JSON.stringify(body)}));
  };
}

test('account data only follows authenticated sessions, rejecting crossed tabs and foreign writes',async()=>{
  const api=fixture();
  const value={username:'Team'};
  assert.equal((await api(null,'profile')).status,401);
  assert.equal((await api('alice','profile',value,{'X-TapeMind-User':'bob'})).status,401);
  assert.equal((await api('alice','profile',value,{origin:'https://other.invalid'})).status,403);
  assert.equal((await api('alice','profile',{...value,bio:'No longer accepted'})).status,400);
  assert.equal((await api('alice','profile',value)).status,200);
  const {profile}=await (await api('alice','profile')).json();
  assert.equal(profile.username,'team');
  assert.ok(profile.nextChangeAt>Date.now());
  assert.deepEqual(await (await api('bob','profile')).json(),{profile:{username:'',nextChangeAt:null}});
});

test('workspace validation and conditional writes prevent stale overwrites',async()=>{
  const api=fixture();
  const save=body=>api('alice','workspace',body);
  const body={revision:null,workspace:{draft,projects:[]}};
  const invalid={...draft,design:{inputs:1,gates:[[2,8]]}};
  assert.equal((await save({revision:null,workspace:{draft:invalid,projects:[]}})).status,400);
  const results=await Promise.all([save(body),save(body)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const current=await (await api('alice','workspace')).json();
  assert.deepEqual(current.workspace,body.workspace);
  assert.deepEqual(await (await api('bob','workspace')).json(),empty);
  assert.equal((await save(body)).status,409);
  assert.equal((await save({...current,workspace:empty.workspace})).status,200);
});

test('guest import is opt-in, account autosave survives reload and concurrent remote edits require consent',async t=>{
  const local=new Map([['tm.builder.draft.v1',JSON.stringify(draft)]]);
  const api=fixture();
  const globals={
    window:new EventTarget(),document:new EventTarget(),
    localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
    fetch:(url,options)=>api(options.headers['X-TapeMind-User'],'workspace',options.body&&JSON.parse(options.body))
  };
  for(const [key,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]});
  }
  const start=id=>startCloud({id},()=>{});
  async function expectStatus(status){
    for(let i=0;i<200&&cloudStatus()!==status;i++)await wait(20);
    assert.equal(cloudStatus(),status);
  }
  let stop=start('alice');
  try{
    await expectStatus('empty');
    local.set('tm.builder.draft.v1',JSON.stringify(initialDraft()));
    assert.equal(hasGuest(),false);
    local.set('tm.builder.draft.v1',JSON.stringify(draft));
    assert.ok(hasGuest());
    assert.deepEqual(workspace(),empty.workspace);
    assert.equal(await importGuest(),1);
    assert.equal(await importGuest(),0);
    editWorkspace({draft});
    stop();
    stop=start('bob');
    await expectStatus('empty');
    assert.deepEqual(workspace(),empty.workspace);
    stop();
    stop=start('alice');
    await expectStatus('saved');
    assert.equal(workspace().projects.length,1);
    assert.equal(local.has('tm.pending.v1.alice'),false);
    const remote=await (await api('alice','workspace')).json();
    assert.deepEqual(remote.workspace.draft,draft);
    await api('alice','workspace',{revision:remote.revision,workspace:empty.workspace});
    editWorkspace({draft:{...draft,sample:1}});
    await expectStatus('conflict');
    assert.equal(workspace().draft.sample,1);
    await resolveConflict('cloud');
    assert.deepEqual(workspace(),empty.workspace);
    assert.equal(local.get('tm.builder.draft.v1'),JSON.stringify(draft));
  }finally{stop()}
});
