import test from 'node:test';
import assert from 'node:assert/strict';
import handler,{authorized,config} from '../netlify/functions/os-api.mjs';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
const request=(path,key)=>new Request('https://example.org/api/os/'+path,{headers:key?{'x-api-key':key}:{}});
test('private endpoints deny anonymous reads and never disclose details',async()=>{
  for(const path of ['overview','gate3-demo','eval-spend-cap']){
    const r=await handler(request(path),{ip:'192.0.2.1'});
    assert.equal(r.status,401);
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.deepEqual(await r.json(),{ok:false,error:'Private OS API'});
  }
});
test('only matching keys work, unset configuration stays closed',()=>{
  const key=randomBytes(32).toString('hex');
  assert.equal(authorized(request('overview',key),undefined),false);
  assert.equal(authorized(request('overview','short'),'short'),false);
  assert.equal(authorized(request('overview',key+'0'),key),false);
  assert.equal(authorized(request('overview',key),key),true);
});
test('OS limit enforced per client without making network requests',async()=>{
  const req=request('overview'),ctx={ip:'192.0.2.2'};
  for(let i=0;i<config.rateLimit.windowLimit;i++)assert.equal((await handler(req,ctx)).status,401);
  assert.equal((await handler(req,ctx)).status,429);
  assert.equal((await handler(req,{ip:'192.0.2.3'})).status,401);
});
test('disclosure and browser policy',()=>{
  const policy=readFileSync(new URL('../netlify.toml',import.meta.url),'utf8');
  for(const item of ['Permissions-Policy','X-Frame-Options','Referrer-Policy','X-Content-Type-Options',"script-src 'self';","frame-ancestors 'none'",'from = "/src/*"','status = 404'])assert.ok(policy.includes(item));
  assert.match(readFileSync(new URL('../security.txt',import.meta.url),'utf8'),/^Contact: https:\/\/github.com\/meftaa\/tapemind-mvp\/security\/advisories\/new\r?$/m);
});
