import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import vm from 'node:vm';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('Railway rejects untrusted calls and separates replies from bounded proposals',async()=>{
  let handler,body,answer='XOR 2',calls=0;
  const token='a'.repeat(64);
  const digest=createHash('sha256').update(token).digest('hex');
  const env={AI_FREE_ONLY:'true',GROQ_FREE_ONLY:'true',GROQ_API_KEY:'test',OPENROUTER_API_KEY:'test',PROXY_SHA256:digest};
  const railway=source('railway/generate.mjs').replace(/^import .*$/gm,'').replace('export async','async');
  handler=vm.runInNewContext(railway+'\nhandler',{createHash,process:{env},URL,Response,AbortSignal,fetch:async(url,opts)=>{
    calls++;
    body=JSON.parse(opts.body);
    const {model}=body;
    assert.equal(model,url.includes('groq.com')?'openai/gpt-oss-20b':'openrouter/free');
    return Response.json({choices:[{message:{content:answer}}]});
  }});
  env.RAILWAY_GIT_COMMIT_SHA='f'.repeat(40);
  const health=await handler(new Request('https://test.invalid/health'));
  assert.deepEqual(await health.json(),{alive:true,protocol:'studio-answers-v2',revision:env.RAILWAY_GIT_COMMIT_SHA});
  const send=(provider,auth=token,extra={})=>handler(new Request('https://test.invalid/generate',{method:'POST',
    headers:{Authorization:'Bearer '+auth},body:JSON.stringify({prompt:'Build XOR',provider,...extra})}));
  assert.equal((await send('groq','')).status,403);
  assert.equal((await send('other')).status,400);
  assert.equal(calls,0);
  for(const p of ['groq','openrouter'])assert.equal((await (await send(p)).json()).spec,'XOR 2');
  for(answer of ['XOR 9','NOT 2','LIMIT 20','NONE','<script>','XOR 2\nOR 3'])
    assert.ok(!(await send('groq')).ok);
  const question={mode:'answer',language:'zh',prompt:'为什么与非门会出现毛刺？'};
  answer='传播延迟不同可能导致毛刺。';
  assert.equal((await (await send('groq',token,question)).json()).answer,answer);
  assert.match(body.messages[0].content,/Simplified Chinese/);
  assert.deepEqual(body.messages[1],{role:'user',content:question.prompt});
  for(answer of ['','x'.repeat(3001),'AND 2',null])assert.equal((await send('groq',token,question)).status,503);
  answer='AND 2';
  assert.equal((await send('groq',token,{...question,mode:'auto'})).status,200);
  assert.equal((await send('groq',token,{...question,language:'invalid'})).status,400);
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
    const {mode,language}=JSON.parse(opts.body);
    if(mode==='answer'&&language==='bn')return Response.json({provider:'groq',answer:'উত্তর',extra:true});
    return Response.json({provider:'groq',spec:'AND 2',unexpected:'ignore'});
  }});
  const site='https://tapemind-demo.netlify.app';
  // Stub inference only, run the actual HTTP admission path with no
  // credentials, storage or network available.
  let calls=0;
  const studio=vm.runInNewContext(code+'\nanswerWithQwen=mockQwen;generate',{
    URL,Response,
    mockQwen:async(prompt,language)=>{
      calls++;
      return Response.json({provider:'qwen',answer:language+' '+prompt});
    }
  });
  const ask=(prompt,language='en',origin=site,target=site)=>studio(new Request(target+'/api/generate',{
    method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({prompt,language,provider:'qwen',mode:'answer'})
  }),{ip:'same-visitor'});
  assert.equal((await ask('password')).status,400);
  assert.equal((await ask('why?','en','https://other.invalid')).status,403);
  assert.equal(calls,0);
  for(let i=0;i<50;i++){
    const lang=i%2?'zh':'en';
    const prompt=(i%2?'电路问题':'Circuit question')+' '+i;
    const res=await ask(prompt,lang);
    assert.equal(res.status,200);
    assert.deepEqual(await res.json(),{provider:'qwen',answer:lang+' '+prompt});
  }
  assert.equal(calls,50);
  for(const host of ['https://tapemind.xyz','https://www.tapemind.xyz']){
    assert.equal((await ask('电路问题','zh',host,host)).status,200);
    assert.equal((await ask('why?','en',site,host)).status,403);
  }
  for(const host of ['http://tapemind.xyz','https://tapemind.xyz.example.org','https://test.tapemind.xyz']){
    assert.equal((await ask('why?','en',host,host)).status,403);
  }
  assert.equal(calls,52);
  const send=(prompt,origin=site,extra={})=>generate(new Request(site+'/api/generate',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({prompt,provider:'groq',...extra})}),{ip:'test'});
  assert.equal((await send('AND','https://other.invalid')).status,403);
  assert.equal((await send('api key')).status,400);
  for(let i=0;i<4;i++)assert.deepEqual(await (await send('AND')).json(),{provider:'groq',spec:'AND 2'});
  assert.equal((await send('AND')).status,429);
  const qa={mode:'answer',language:'bn'};
  assert.equal((await send('প্রশ্ন',site,qa)).status,429);
  assert.equal((await (await send('AND')).json()).error,'limit');
  records.clear();
  const daily={period:Math.floor(Date.now()/86400000),n:20};
  for(const provider of ['groq','openrouter']){
    records.set('daily-'+provider,daily);
    const full=await send('AND',site,{provider});
    assert.equal(full.status,429);
    assert.equal((await full.json()).error,provider==='groq'?'capacity':'limit');
    assert.equal(records.get('daily-'+provider).n,20);
  }
  records.clear();
  assert.equal((await send('api key',site,qa)).status,400);
  assert.equal((await send('x '.repeat(251),site,qa)).status,400);
  assert.equal((await send('why?',site,{mode:'answer'})).status,503);
  assert.deepEqual(await (await send('প্রশ্ন',site,qa)).json(),{provider:'groq',answer:'উত্তর'});
});
