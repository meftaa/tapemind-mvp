import test from 'node:test';
import assert from 'node:assert/strict';
import {readiness} from '../netlify/functions/ready.mjs';

test('deployment check only probes a fixed key and never returns record contents or errors',async()=>{
  const request=(path='',method='GET')=>new Request('https://tapemind.xyz/api/ready'+path,{method});
  const calls=[];
  const check=readiness(()=>({async get(key){calls.push(key);return {sensitive:'example'};}}),()=> 'supabase');
  for(const req of [request('?foo=bar'),request('','POST'),request('/other'),new Request('https://example.org/api/ready')])
    assert.equal((await check(req)).status,404);
  assert.deepEqual(calls,[]);
  for(const res of await Promise.all([check(request()),check(request())])){
    assert.deepEqual(await res.json(),{storage:'database'});
    assert.equal(res.headers.get('cache-control'),'no-store');
  }
  assert.deepEqual(calls,['health/read-only']);
  const down=readiness(()=>{throw Error('private detail')},()=> 'netlify');
  const out=await down(request());
  assert.equal(out.status,503);
  assert.equal(await out.text(),'');
});
