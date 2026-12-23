import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import vm from 'node:vm';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('Railway rejects untrusted calls and returns bounded circuit proposals only',async()=>{
  let handler,answer='XOR 2',calls=0;
  const token='a'.repeat(64);
  const digest=createHash('sha256').update(token).digest('hex');
  const env={AI_FREE_ONLY:'true',GROQ_FREE_ONLY:'true',GROQ_API_KEY:'test',OPENROUTER_API_KEY:'test',PROXY_SHA256:digest};
  const Bun={serve:o=>handler=o.fetch,CryptoHasher:class{constructor(){return createHash('sha256')}}};
  vm.runInNewContext(source('railway/generate.mjs'),{Bun,process:{env},URL,Response,AbortSignal,fetch:async(url,opts)=>{
    calls++;
    const {model}=JSON.parse(opts.body);
    assert.equal(model,url.includes('groq.com')?'llama-3.1-8b-instant':'openrouter/free');
    return Response.json({choices:[{message:{content:answer}}]});
  }});
  const send=(provider,auth=token)=>handler(new Request('https://test.invalid/generate',{method:'POST',
    headers:{Authorization:'Bearer '+auth},body:JSON.stringify({prompt:'Build XOR',provider})}));
  assert.equal((await send('groq','')).status,403);
  assert.equal((await send('other')).status,400);
  assert.equal(calls,0);
  for(const p of ['groq','openrouter'])assert.equal((await (await send(p)).json()).spec,'XOR 2');
  for(answer of ['XOR 9','NOT 2','LIMIT 20','NONE','<script>','XOR 2\nOR 3'])
    assert.ok(!(await send('groq')).ok);
  env.AI_FREE_ONLY='false';
  assert.equal((await send('openrouter')).status,503);
});

test('production proxy checks origin, rate, secret handling and fixed destination',async()=>{
  const records=new Map();
  const store={get:k=>records.get(k),set:(k,v)=>records.set(k,v),
    getWithMetadata:k=>records.has(k)?{data:records.get(k),etag:'existing'}:null,
    setJSON(k,v){records.set(k,v);return {modified:true}}};
  const code=source('netlify/functions/generate.mjs').replace(/^import .*$/gm,'').replace('export const','const').replace('export default ','');
  const generate=vm.runInNewContext(code+'\ngenerate',{createHmac,createHash,randomBytes,URL,Response,AbortSignal,getStore:()=>store,fetch:async (url,opts)=>{
    assert.equal(url,'https://tapemind-generate-production.up.railway.app/generate');
    assert.equal(opts.headers.Authorization,'Bearer '+records.get('auth-v1'));
    return Response.json({provider:'groq',spec:'AND 2',unexpected:'ignore'});
  }});
  const site='https://tapemind-demo.netlify.app';
  const send=(prompt,origin=site)=>generate(new Request(site+'/api/generate',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({prompt,provider:'groq'})}),{ip:'test'});
  assert.equal((await send('AND','https://other.invalid')).status,403);
  assert.equal((await send('api key')).status,400);
  for(let i=0;i<4;i++)assert.deepEqual(await (await send('AND')).json(),{provider:'groq',spec:'AND 2'});
  assert.equal((await send('AND')).status,429);
});
