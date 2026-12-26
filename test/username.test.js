import test from 'node:test';
import assert from 'node:assert/strict';
import {accountHandler} from '../netlify/lib/account.mjs';
import {migrateProfile,releaseUsernameOnDeletion,saveUsername} from '../netlify/lib/username.mjs';

const origin='https://tapemind.xyz';
const month=30*86400000;
const blank={username:'',nextChangeAt:null};

function fixture() {
  const rows=new Map(), writes=[];
  let etag=0;
  const store={
    list:({prefix})=>({blobs:[...rows.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
    delete:key=>rows.delete(key),
    get:key=>rows.get(key)?.data??null,
    getWithMetadata:key=>rows.get(key)??null,
    setJSON(key,data,condition){
      writes.push({key,condition});
      if(condition?.onlyIfNew && rows.has(key))return {modified:false};
      if(condition?.onlyIfMatch && condition.onlyIfMatch!==rows.get(key)?.etag)return {modified:false};
      rows.set(key,{data,etag:String(++etag)});
      return {modified:true};
    }
  };
  const api=(id,body)=>{
    const handler=accountHandler(()=>({id}),url=>url.origin===origin,()=>store);
    return handler(new Request(origin+'/api/account/profile',{
      method:body===undefined?'GET':'PUT',headers:{'X-TapeMind-User':id,origin,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    }));
  };
  return {api,store,rows,writes};
}

test('username is optional and strictly bounded, with ASCII case normalization and no legacy writes',async()=>{
  const {api,rows}=fixture();
  for(const username of [null,0,[],{},'a','ab','a'.repeat(21),'a-b','a b','abc\n','A.B','@id','联系我','বাংলা','Key']){
    const r=await api('one',{username});
    assert.equal(r.status,400);
    assert.equal((await r.json()).error,'invalid');
  }
  for(const body of [null,{},[],{name:'One',bio:'two'},{username:'abc',name:'Name'},{username:'abc',bio:'text'},{username:'abc',nextChangeAt:1}]){
    assert.equal((await api('one',body)).status,400);
  }
  assert.deepEqual(await (await api('one',{username:''})).json(),{profile:blank});
  assert.equal(rows.size,0);
  for(const username of ['X_1','A'.repeat(20)]){
    const r=await api(username,{username});
    assert.equal(r.status,200);
    assert.equal((await r.json()).profile.username,username.toLowerCase());
  }
});

test('all reserved names are rejected before reserving any storage',async()=>{
  const {api,rows}=fixture();
  for(const username of ['ADMIN','tapeMind','Tapeout','GUARDIAN','Support','official']){
    const r=await api('one',{username});
    assert.equal(r.status,400);
    assert.deepEqual(await r.json(),{error:'reserved'});
  }
  assert.equal(rows.size,0);
});

test('racing accounts cannot claim the same case-folded name or the same released name',async()=>{
  const {api,store,writes}=fixture();
  for(let round=0;round<2;round++){
    const users=Array.from({length:20},(_,i)=>'user'+round+'_'+i);
    const responses=await Promise.all(users.map((id,i)=>api(id,{username:i%2?'Circuit_7':'CIRCUIT_7'})));
    const winner=responses.findIndex(r=>r.status===200);
    assert.notEqual(winner,-1);
    assert.equal(responses.filter(r=>r.status===200).length,1);
    for(const [i,id] of users.entries()){
      if(i!==winner){
        assert.equal(responses[i].status,409);
        assert.deepEqual(await responses[i].json(),{error:'taken'});
      }
      assert.equal((await migrateProfile(store,id)).username,i===winner?'circuit_7':'');
    }
    await releaseUsernameOnDeletion(store,users[winner]);
    assert.deepEqual(store.get('username/circuit_7'),{released:true});
  }
  const claims=writes.filter(w=>w.key==='username/circuit_7');
  assert.deepEqual(claims[0].condition,{onlyIfNew:true});
  assert.ok(claims.every(w=>w.condition.onlyIfNew||w.condition.onlyIfMatch));
});

test('one account cannot race itself to occupy two names',async()=>{
  const {store}=fixture();
  const names=['first','second'];
  const attempts=await Promise.all(names.map(username=>saveUsername(store,'a',{username},1)));
  assert.equal(attempts.filter(r=>r.profile).length,1);
  const owner=await migrateProfile(store,'a');
  const free=names.find(name=>name!==owner.username);
  assert.equal((await saveUsername(store,'b',{username:free},1)).profile.username,free);
});

test('30 days from initial claim and successful rename, no lock reset on idempotent saves or failed claims',async()=>{
  const {store}=fixture();
  const save=(username,now)=>saveUsername(store,'a',{username},now);
  const first=await save('FIRST',1);
  assert.deepEqual(first.profile,{username:'first',nextChangeAt:1+month});
  assert.deepEqual(await save('first',month),first);
  assert.equal((await save('',month)).status,400);
  assert.deepEqual(await save('second',month),{status:429,error:'cooldown',nextChangeAt:1+month});
  await saveUsername(store,'b',{username:'taken'},1);
  assert.equal((await save('TAKEN',1+month)).error,'taken');
  assert.deepEqual(await migrateProfile(store,'a'),first.profile);
  const second=await save('second',1+month);
  assert.deepEqual(second.profile,{username:'second',nextChangeAt:1+2*month});
  assert.equal((await saveUsername(store,'c',{username:'FIRST'},1+month)).profile.username,'first');
  assert.equal((await save('third',2*month)).status,429);
  assert.equal((await save('third',1+2*month)).profile.username,'third');
});

test('legacy personal details are purged from Blobs and never returned, without touching workspace data',async()=>{
  const {store,api}=fixture();
  for(const legacy of [{bio:'old'},{name:'Old Name'},{displayName:'Old Name',bio:'old'},{name:'Old Name',bio:'old'}]){
    store.setJSON('profile/member',legacy);
    store.setJSON('workspace/member',{draft:'untouched'});
    assert.deepEqual(await (await api('member')).json(),{profile:blank});
    assert.deepEqual(store.get('profile/member'),blank);
    assert.deepEqual(store.get('workspace/member'),{draft:'untouched'});
  }
  store.setJSON('profile/member',{bio:'old'});
  assert.equal((await api('member',{username:'NEW'})).status,200);
  const valid=store.get('profile/member');
  assert.equal(valid.username,'new');
  assert.ok(!Object.hasOwn(valid,'bio'));
  store.setJSON('profile/member',{...valid,bio:'old',name:'old'});
  await migrateProfile(store,'member');
  assert.deepEqual(store.get('profile/member'),valid);
  assert.equal(await migrateProfile(store,'absent'),null);
});

test('an interrupted claim resumes on read and an interrupted release cannot orphan a name',async()=>{
  const {store}=fixture();
  const set=store.setJSON;
  store.setJSON=(key,data,condition)=>{
    if(key==='profile/a' && data.username==='first' && !data.pending)throw Error('profile fault');
    return set(key,data,condition);
  };
  await assert.rejects(saveUsername(store,'a',{username:'first'},1),/profile fault/);
  store.setJSON=set;
  assert.equal((await migrateProfile(store,'a')).username,'first');
  store.setJSON=(key,data,condition)=>{
    if(key==='username/first' && data.released)throw Error('release fault');
    return set(key,data,condition);
  };
  await assert.rejects(releaseUsernameOnDeletion(store,'a'),/release fault/);
  store.setJSON=set;
  assert.equal((await saveUsername(store,'b',{username:'first'},1)).profile.username,'first');
  await releaseUsernameOnDeletion(store,'a');
  assert.equal(store.get('username/first').owner,'b');
});

test('deleting the account profile directly also frees its former name, without stale releases removing its next owner',async()=>{
  const {store,rows}=fixture();
  await saveUsername(store,'old',{username:'reused'});
  rows.delete('profile/old');
  assert.equal((await saveUsername(store,'new',{username:'Reused'})).profile.username,'reused');
  await releaseUsernameOnDeletion(store,'old');
  assert.equal((await saveUsername(store,'third',{username:'REUSED'})).error,'taken');
  assert.equal(store.get('username/reused').owner,'new');
});

import {migrateProfiles,eraseAccount} from '../scripts/profile-maintenance.mjs';
import {initials} from '../src/web/profile.js';

test('initials respect graphemes and missing Google names',()=>{
  assert.equal(initials('Alex Q Chen'),'AC');
  assert.equal(initials('李明'),'李');
  assert.equal(initials('মিনা দাস'),'মিদা');
  assert.equal(initials('', 'alex@example.org'),'A');
});

test('dormant profile migration and scoped account erasure support dry runs',async()=>{
  const {store}=fixture(),auth=fixture().store;
  const id='a'.repeat(64),other='b'.repeat(64),alias='c'.repeat(64);
  store.setJSON('profile/'+id,{displayName:'old',bio:'old'});
  assert.equal((await migrateProfiles(store)).legacy,1);
  assert.equal(store.get('profile/'+id).bio,'old');
  await migrateProfiles(store,true);
  assert.deepEqual(store.get('profile/'+id),blank);
  await saveUsername(store,id,{username:'example'});
  assert.equal((await migrateProfiles(store,true)).legacy,0);
  auth.setJSON('identity/'+id,{id});
  auth.setJSON('identity/'+alias,{owner:id});
  auth.setJSON('session/1',{user:{id}});
  auth.setJSON('session/2',{user:{id:other}});
  auth.setJSON('flow/3',{link:{id}});
  for(const key of [id,other]){
    store.setJSON('workspace/'+key,{revision:1});
    store.setJSON('reviews/'+key,{revision:1,reviews:[]});
  }
  await assert.rejects(eraseAccount(auth,store,alias,true));
  await eraseAccount(auth,store,id);
  assert.ok(auth.get('session/1'));
  assert.equal(store.get('profile/'+id).username,'example');
  await eraseAccount(auth,store,id,true);
  for(const key of ['identity/'+id,'identity/'+alias,'session/1','flow/3'])assert.equal(auth.get(key),null);
  assert.ok(auth.get('session/2'));
  assert.ok(store.get('reviews/'+other));
  assert.equal(store.get('reviews/'+id),null);
  assert.ok(store.get('workspace/'+other));
  assert.equal(store.get('workspace/'+id),null);
  assert.equal(store.get('profile/'+id),null);
  assert.equal((await saveUsername(store,other,{username:'example'})).profile.username,'example');
});
