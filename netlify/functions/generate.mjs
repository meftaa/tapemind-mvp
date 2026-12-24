import { createHash, randomBytes, createHmac } from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const config = { path:'/api/generate', rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
const origins=new Set(['https://tapemind-demo.netlify.app','https://tapemind.xyz','https://www.tapemind.xyz']);
const endpoint='https://tapemind-generate-production.up.railway.app/generate';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});

// Keep the credential in the site store. Only its SHA-256 fingerprint is public.
async function credential(store){
  const name='auth-v1';
  let key=await store.get(name);
  if(!key){
    await store.set(name,randomBytes(32).toString('hex'),{onlyIfNew:true});
    key=await store.get(name);
  }
  if(!/^[0-9a-f]{64}$/.test(key))throw Error('unavailable');
  return key;
}

// Bounded counters, reset in UTC. Atomic writes across warm and cold instances.
async function reserve(store,name,period,max){
  for(let i=0;i<4;i++){
    const row=await store.getWithMetadata(name,{type:'json'});
    const n=row?.data.period===period?row.data.n:0;
    if(n>=max)return false;
    const result=await store.setJSON(name,{period,n:n+1},row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
    if(result.modified)return true;
  }
  return false;
}

// This model runs on the function host. It has no third-party API budget.
// Netlify's per-IP rate limit still protects the endpoint.
async function answerWithQwen(prompt,language){
  try{
    const runtime=new URL('file://'+process.cwd()+'/inference/respond.mjs');
    const {respond}=await import(runtime.href);
    const result=await respond(prompt,language);
    return reply({provider:'qwen',...result},result.answer?200:503);
  }catch{return reply({error:'runtime'},503)}
}

function legacyStore(){
  return getStore({name:'tm-generate-v1',consistency:'strong'});
}

export default async function generate(req,context){
  const url=new URL(req.url);
  const origin=url.origin;
  if(!origins.has(origin)||url.search)return reply({error:'origin'},403);
  try{
    if(req.method==='GET'){
      const key=await credential(legacyStore());
      return reply({fingerprint:createHash('sha256').update(key).digest('hex')});
    }
    if(req.method!=='POST'||req.headers.get('origin')!==origin||
       req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'origin'},403);
    const raw=await req.text();
    if(raw.length>4096)return reply({error:'size'},413);
    let body;
    try{body=JSON.parse(raw)}catch{return reply({error:'request'},400)}
    const {prompt,provider,mode='build',language='en'}=body||{};
    if(!['groq','openrouter','qwen'].includes(provider)||typeof prompt!=='string'||!prompt.trim()||!['build','answer','auto'].includes(mode)||
       !['en','zh','bn'].includes(language)||prompt.length>(mode==='answer'?500:160)||
       /https?:|[a-z0-9_-]{30,}|password|private key|seed phrase|api[_ -]?key|密码|私钥|助记词|পাসওয়ার্ড/i.test(prompt))
      return reply({error:'request'},400);
    if(provider==='qwen')return answerWithQwen(prompt,language);

    const store=legacyStore();
    const key=await credential(store);
    const minute=Math.floor(Date.now()/60000);
    const slot=createHmac('sha256',key).update(context.ip||'unknown').digest('hex').slice(0,3);
    if(!await reserve(store,'bucket-'+slot,minute,4))return reply({error:'limit'},429);
    // A full Groq daily budget can use the normal free-provider fallback.
    // The second request still needs its own IP and provider reservations.
    if(!await reserve(store,'daily-'+provider,Math.floor(minute/1440),20))
      return reply({error:provider==='groq'?'capacity':'limit'},429);
    const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(24500),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({prompt,provider,mode,language})});
    const data=await res.json();
    if(res.ok&&data.provider===provider&&mode!=='build'&&typeof data.answer==='string'&&data.answer.trim()&&data.answer.length<=3000)
      return reply({provider,answer:data.answer.trim()});
    if(!res.ok||data.provider!==provider||mode==='answer'||typeof data.spec!=='string'||!/^[A-Z]{2,5} [0-9]{1,2}$/.test(data.spec)){
      const error=['unsupported','capacity','unconfigured','invalid','authorization'].includes(data.error)?data.error:'unavailable';
      return reply({error},error==='unsupported'?422:503);
    }
    return reply({provider,spec:data.spec});
  }catch{return reply({error:'unavailable'},503)}
}
