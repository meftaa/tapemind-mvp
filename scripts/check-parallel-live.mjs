// A guest smoke test. No passwords, sessions, customer records or writes.
import {setTimeout as delay} from 'node:timers/promises';
import {checkAssets} from './check-assets.mjs';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const site='https://tapemind.xyz';
const rev=process.env.GITHUB_SHA;
if(!/^[a-f0-9]{40}$/.test(rev))throw Error('Expected the full release SHA');
const get=(path,options={})=>fetch(site+path,{
  signal:AbortSignal.timeout(32000),redirect:'error',credentials:'omit',...options
});
const requireOk=(condition,message)=>{if(!condition)throw Error(message)};
const deployed=async()=> (await (await get('/assets/revision.txt',{headers:{'Cache-Control':'no-cache'}})).text()).trim()===rev;
for(let i=0;!await deployed().catch(()=>false);i++){
  if(i>=36)throw Error('Expected release not live yet');
  await delay(8000);
}
console.log('HTTPS release matches commit');
const response=await get('/');
const html=await response.text();
requireOk(response.ok&&html.includes('id="parallel"')&&response.headers.has('content-security-policy'),'Missing Studio or security policy');
const scratch=mkdtempSync(join(tmpdir(),'guest-release-'));
try{
  writeFileSync(join(scratch,'index.html'),html);
  const files=new Set(['/assets/studio.js','/assets/shell.js','/assets/parallel.css']);
  for(const path of files){
    requireOk(files.size<125,'Unexpected number of assets');
    const response=await get(path);
    requireOk(response.ok&&/javascript|css/.test(response.headers.get('content-type')), 'Missing release asset');
    const text=await response.text();
    writeFileSync(join(scratch,path.split('/').pop()),text);
    for(const match of text.matchAll(/["']\.\/([\w-]+\.js)["']/g))files.add('/assets/'+match[1]);
  }
  requireOk([...files].some(p=>/\/parallel-[\w-]+\.js$/.test(p)),'Review bundle missing');
  checkAssets(scratch);
  console.log('Studio assets and credential checks passed');
}finally{rmSync(scratch,{recursive:true,force:true})}
const ready=await get('/api/ready');
requireOk(ready.ok,'Account storage unavailable');
const {storage}=await ready.json();
requireOk(['database','object-store'].includes(storage),'Unrecognized readiness response');
console.log('::notice::Account storage read succeeded on '+storage);
const session=await get('/api/auth/session');
const guest=await session.json();
requireOk(session.ok&&guest.user===null&&guest.googleConfigured===true,'Google sign-in configuration unavailable');
for(const path of ['workspace','reviews']){
  const res=await get('/api/account/'+path);
  requireOk(res.status===401&&res.headers.get('cache-control')?.includes('no-store'),'Guest privacy check failed');
}
console.log('Google sign-in configured and guest isolation verified');
const prompt='Digital circuit. 8 inputs, 28 gates, depth 21. simultaneous input overrides (3 held, 32 distinct test inputs), all cases. Output changed 128/256, rises 64, falls 64, high count 128 to 128. Suggest a follow-up test in one sentence without numbers or hardware predictions. How can I test my XOR chip?';
const model=await get('/api/generate',{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},
  body:JSON.stringify({provider:'qwen',mode:'answer',language:'en',prompt})});
const result=await model.json().catch(()=>null);
requireOk(model.ok&&result?.provider==='qwen'&&typeof result.answer==='string'&&result.answer.trim(),
  'Review model request failed with status '+model.status);
console.log('Live model returned an answer');
requireOk(await deployed(),'Deployment changed during checks');
