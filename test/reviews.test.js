import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {accountHandler} from '../netlify/lib/account.mjs';
import {createCodec} from '../netlify/lib/record-codec.mjs';
import {trustedOrigin} from '../netlify/lib/session.mjs';
import {initialDraft} from '../src/web/builder.js';

const origin='https://tapemind.xyz';
const empty={revision:null,reviews:[]};
const review={name:'Pin test',chipName:'XOR',design:initialDraft().design,target:'XOR',width:8,
  scenario:{type:'multi',values:[1,null,0,null,null,null,null,1]},samples:null};
const create={revision:null,review};

// Use the server's actual record encoding and both conditional write modes.
function fixture(){
  const rows=new Map(),ns='tm-account-v1',codec=createCodec(randomBytes(32).toString('base64'));
  const store={
    get(key){
      const row=rows.get(key);
      return row?codec.decode(ns,key,row.bytes):null;
    },
    getWithMetadata(key){
      const row=rows.get(key);
      return row?{etag:row.etag,data:this.get(key)}:null;
    },
    setJSON(key,value,condition){
      const row=rows.get(key);
      if(condition.onlyIfNew?row:!row||condition.onlyIfMatch!==row.etag)return {modified:false};
      rows.set(key,{etag:randomUUID(),bytes:codec.encode(ns,key,value)});
      return {modified:true};
    }
  };
  const api=(id,body,options={})=>{
    const handle=accountHandler(()=>id?{id}:null,trustedOrigin,()=>store);
    const headers=new Headers({origin,'Content-Type':'application/json','X-TapeMind-User':id,...options.headers});
    if(options.noHeader)headers.delete('X-TapeMind-User');
    return handle(new Request(origin+'/api/account/reviews'+(options.suffix??''),{
      method:body===undefined?'GET':'PUT',headers,body:JSON.stringify(body)
    }));
  };
  return {api,store,rows};
}

test('private review history requires the session owner and rejects foreign origins, URL selectors and switched tabs',async()=>{
  const {api,rows}=fixture();
  for(const body of [undefined,create]){
    assert.equal((await api(null,body)).status,401);
    assert.equal((await api('alice',body,{noHeader:true})).status,401);
    assert.equal((await api('alice',body,{headers:{'X-TapeMind-User':'bob'}})).status,401);
    assert.equal((await api('alice',body,{suffix:'?user=bob'})).status,404);
  }
  assert.equal((await api('alice',create,{headers:{origin:'https://other.example'}})).status,403);
  assert.equal((await api('alice',create,{headers:{'Content-Type':'text/plain'}})).status,403);
  assert.equal(rows.size,0);
  const saved=await api('alice',create);
  assert.equal(saved.status,200);
  assert.equal(saved.headers.get('Cache-Control'),'private, no-store');
  const collection=await saved.json();
  assert.deepEqual([...rows.keys()],['reviews/alice']);
  assert.deepEqual(await (await api('bob')).json(),empty);
  assert.equal((await api('bob',{revision:null,deleteId:collection.reviews[0].id})).status,409);
  assert.deepEqual(await (await api('alice')).json(),collection);
});

test('server recomputes counts for all scenarios and keeps custom replay duplicates across save, load and deletion',async()=>{
  const {api,store}=fixture();
  const write=body=>api('alice',body);
  const workspace={revision:randomUUID(),workspace:{draft:null,projects:[]}};
  store.setJSON('workspace/alice',workspace,{onlyIfNew:true});
  let saved=await (await write(create)).json();
  const {id,date,...details}=saved.reviews[0];
  assert.match(id,/^[a-f\d-]{36}$/);
  assert.equal(new Date(date).toISOString(),date);
  assert.deepEqual(details,{...review,changed:128,total:256});
  const samples=[0,0,1,2,3];
  for(const [scenario,changed] of [
    [{type:'multi',values:[1,0]},3],
    [{type:'flip',index:0,value:0},5],
    [{type:'pin',index:1,value:0},2],
    [{type:'gate',index:3,value:1},3],
    [{type:'compare',design:{inputs:2,gates:[[0,0]]}},3]
  ]){
    const data={...review,width:2,scenario,samples,target:null};
    const result=await write({revision:saved.revision,review:data});
    assert.equal(result.status,200);
    saved=await result.json();
    assert.deepEqual(saved.reviews[0].samples,samples);
    assert.deepEqual(saved.reviews[0].scenario,scenario);
    assert.equal(saved.reviews[0].total,samples.length);
    assert.equal(saved.reviews[0].changed,changed);
  }
  assert.deepEqual(await (await write()).json(),saved);
  const after=await (await write({revision:saved.revision,deleteId:id})).json();
  assert.deepEqual(after.reviews,saved.reviews.slice(0,-1));
  assert.notEqual(after.revision,saved.revision);
  assert.deepEqual(store.get('workspace/alice'),workspace);
});

test('malformed and oversized saves, injected summary fields and invalid original targets fail before writing',async()=>{
  const {api,rows}=fixture();
  for(const patch of [
    {name:' '},{chipName:'a'.repeat(161)},{chipName:'A\nB'},{target:'MAJ'},{target:'fake'},{width:1},{width:9},
    {samples:[]},{samples:[256]},{samples:Array(10001).fill(0)},{scenario:{type:'multi',values:[0,0]}},
    {scenario:{type:'pin',index:8,value:1}},{scenario:{type:'flip',index:0,value:2}},
    {scenario:{type:'gate',index:99,value:1}},{scenario:{type:'compare',design:review.design}},
    {scenario:{...review.scenario,metadata:'hidden'}},{design:{inputs:2,gates:[[2,4]]}},
    {design:{...review.design,extra:'hidden'}},{changed:1},{id:'server'},{user:'alice'}
  ])assert.equal((await api('alice',{...create,review:{...review,...patch}})).status,400);
  for(const body of [null,[],{},review,{...create,deleteId:randomUUID()},{...create,revision:32}])
    assert.equal((await api('alice',body)).status,400);
  assert.equal((await api('alice',{name:'测'.repeat(25000)})).status,413);
  assert.equal(rows.size,0);
});

test('concurrent changes and stale deletes fail safely, history limit never silently discards a test',async()=>{
  const {api,store}=fixture();
  const write=body=>api('alice',body);
  const statuses=async body=>(await Promise.all([write(body),write(body)])).map(r=>r.status).sort();
  assert.deepEqual(await statuses(create),[200,409]);
  let saved=await (await write()).json();
  const deletion={revision:saved.revision,deleteId:saved.reviews[0].id};
  assert.deepEqual(await statuses(deletion),[200,409]);
  assert.equal((await write(create)).status,409);
  saved=await (await write()).json();
  assert.deepEqual(saved.reviews,[]);
  for(let i=0;i<20;i++){
    const result=await write({revision:saved.revision,review:i===0?{...review,samples:Array(10000).fill(255)}:review});
    assert.equal(result.status,200);
    saved=await result.json();
  }
  assert.equal(saved.reviews.at(-1).total,10000);
  assert.equal((await write({revision:saved.revision,review})).status,422);
  assert.deepEqual(await (await write()).json(),saved);
  store.get=()=>{throw Error('private storage details')};
  const failed=await write();
  assert.equal(failed.status,503);
  assert.deepEqual(await failed.json(),{error:'unavailable'});
});
