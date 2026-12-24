// Run on a trusted operator machine, never a request handler or public CI runner.
import {getStore} from '@netlify/blobs';
import {pathToFileURL} from 'node:url';
import {copyRecords} from '../netlify/lib/copy-records.mjs';
import {createCodec} from '../netlify/lib/record-codec.mjs';
import {scopes,control,database,checkReady} from '../netlify/lib/storage.mjs';
import {writeArchive,readArchive} from './record-archive.mjs';

async function compareAll(source,target,apply=false) {
  const report={};
  for(const name of scopes){
    report[name]=await copyRecords(source(name),target(name),{apply});
  }
  return report;
}
function complete(report) {
  if(scopes.some(name=>report[name].missing))throw Error('Partial copy');
}

// Copy exclusively from a verified snapshot. No source writes, overwrites or deletes.
// Recheck all three namespaces before recording readiness, independent of write order.
export async function migrate({source,target,site,archive,apply=false,guard}) {
  if(!site || typeof apply!=='boolean')throw Error('Missing migration options');
  const marker=target(control);
  if(await marker.get('ready'))throw Error('Target already initialized');
  const plan=await compareAll(source,target);
  if(!apply)return plan;
  if(!plan['tm-auth-v1'].source && !plan['tm-account-v1'].source)throw Error('Empty account source');
  if(!archive || typeof guard!=='function')throw Error('Missing safety checks');
  await guard();
  complete(await compareAll(source,archive));
  const report=await compareAll(archive,target,true);
  complete(report);
  complete(await compareAll(source,target));
  await guard();
  const counts=Object.fromEntries(scopes.map(name=>[name,report[name].verified]));
  const result=await marker.setJSON('ready',{site,version:1,counts},{onlyIfNew:true});
  if(!result.modified)throw Error('Concurrent migration');
  await checkReady(target,site);
  return report;
}

async function pausedSite(site,token) {
  const info=await fetch('https://api.netlify.com/api/v1/sites/'+site,{
    headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(!info.ok)throw Error('Site unavailable');
  const row=await info.json();
  if(row.id!==site || row.custom_domain!=='tapemind.xyz')throw Error('Wrong site');
  for(const path of ['auth/session','account/profile','community']){
    const res=await fetch('https://tapemind.xyz/api/'+path,{redirect:'error',signal:AbortSignal.timeout(15000)});
    if(res.status!==503 || res.headers.get('x-tapemind-storage')!=='paused')throw Error('Traffic not paused');
  }
}

async function run(args,env){
  const [command,file]=args;
  if(!['plan','apply','restore','backup'].includes(command)||args.length!==(command==='plan'?1:2)){
    throw Error('Expected plan, apply <new-file>, backup <new-file> or restore <file>');
  }
  const {NETLIFY_SITE_ID:site,NETLIFY_AUTH_TOKEN:token}=env;
  if(!/^[0-9a-f-]{36}$/.test(site??'')||!token)throw Error('Missing Netlify operator configuration');
  const blobs=name=>getStore({name,siteID:site,token,consistency:'strong'});
  const db=database(env);
  const guard=()=>pausedSite(site,token);
  try{
    if(command==='plan')return await migrate({source:blobs,target:db.open,site});
    if(env.TM_BACKUP_KEY===env.TM_DATA_KEY)throw Error('Separate backup key required');
    const codec=createCodec(env.TM_BACKUP_KEY);
    await guard();
    if(command==='restore'){
      // Restore only to a separate, uninitialized project. Authenticate site binding.
      const archive=await readArchive(file,codec,scopes,site);
      return await migrate({source:archive,target:db.open,site,archive,apply:true,guard});
    }
    const source=command==='backup'?db.open:blobs;
    if(command==='backup')await checkReady(source,site);
    await writeArchive(file,codec,source,scopes,site);
    const archive=await readArchive(file,codec,scopes,site);
    if(command==='backup'){
      const report=await compareAll(source,archive);
      complete(report);
      return report;
    }
    return await migrate({source,target:db.open,site,archive,apply:true,guard});
  }finally{await db.close()}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(await run(process.argv.slice(2),process.env),null,2))}
  catch{
    console.error('Storage operation stopped. Check operator configuration, freeze, archive and target. Do not switch storage.');
    process.exitCode=1;
  }
}
