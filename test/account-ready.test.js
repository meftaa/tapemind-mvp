import test from 'node:test';
import assert from 'node:assert/strict';
import {readiness} from '../netlify/functions/ready.mjs';

const endpoint='https://tapemind.xyz/api/ready';
const request=(suffix='',method='POST',auth=true)=>new Request(endpoint+suffix,{
  method,headers:auth?{Authorization:'Bearer fixture'}:{}
});
const claims={repository:'meftaa/tapemind-mvp',repository_id:'1501967371',ref:'refs/heads/main',
  workflow_ref:'meftaa/tapemind-mvp/.github/workflows/parallel-live.yml@refs/heads/main',
  event_name:'push',runner_environment:'github-hosted'};
const context={site:{id:'example'}};

test('release verification never opens storage for a guest or unrelated job',async()=>{
  let called=false;
  const open=()=>{called=true;throw Error('unexpected')};
  const check=readiness({identity:async()=>claims,open});
  for(const req of [request('?a=b'),request('','GET'),request('/other'),request('','POST',false)])
    assert.equal((await check(req,context)).status,404);
  for(const field of Object.keys(claims)){
    const other=readiness({identity:async()=>({...claims,[field]:'other'}),open});
    assert.equal((await other(request(),context)).status,404);
  }
  const fail=readiness({identity:async()=>{throw Error('invalid')},open});
  assert.equal((await fail(request(),context)).status,404);
  assert.equal(called,false);
});

test('release verification makes fixed read-only checks and never returns record contents or errors',async()=>{
  const calls=[];
  const env={TM_STORAGE:'netlify',TM_SITE_ID:'example',TM_DATA_KEY:'fixture'};
  const open=()=>({async get(key){calls.push(key);return {sensitive:'example'}}});
  const connect=()=>({
    open:name=>({async get(key){calls.push([name,key]);return null}}),
    close:async()=>calls.push('close')
  });
  const options={open,connect,identity:async()=>claims,env};
  const res=await readiness(options)(request(),context);
  assert.deepEqual(calls,['health/read-only',['tm-migration-v1','ready'],'close']);
  assert.equal(await res.text(),'database-connected');
  assert.match(res.headers.get('cache-control'),/no-store/);
  const down=readiness({...options,connect:()=>{throw Error('private detail')}});
  for(const out of [await down(request(),context),await down(request(),{})]){
    assert.equal(out.status,503);
    assert.equal(await out.text(),'');
  }
  env.TM_STORAGE='supabase';
  assert.equal(await (await down(request(),context)).text(),'database-active');
});
