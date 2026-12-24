// Temporary operator-only readiness check. Never serialize errors, counts, keys or rows.
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {getStore} from '@netlify/blobs';
import {database,scopes,control} from '../lib/storage.mjs';
import {copyRecords} from '../lib/copy-records.mjs';
const issuer='https://token.actions.githubusercontent.com';
const jwks=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repository='meftaa/tapemind-mvp';
const ref='refs/heads/main';
const audience='https://tapemind.xyz/api/storage-plan';
export const config={path:'/api/storage-plan',rateLimit:{windowLimit:4,windowSize:60,aggregateBy:['ip','domain']}};
const response=(result,status=200)=>new Response(result,{status,headers:{'Cache-Control':'no-store'}});
export default async function handler(req,context){
  if(req.method!=='POST'||new URL(req.url).origin!=='https://tapemind.xyz'||
     Date.now()>=Date.parse('2026-12-24T13:35:00Z'))return response('closed',404);
  const token=req.headers.get('authorization')?.match(/^Bearer ([^ ]+)$/)?.[1];
  if(!token)return response('closed',404);
  try{
    const {payload:p}=await jwtVerify(token,jwks,{issuer,audience,algorithms:['RS256'],maxTokenAge:'90s',requiredClaims:['exp','iat']});
    if(p.repository!==repository||p.repository_id!=='1501967371'||p.ref!==ref||
       p.workflow_ref!==repository+'/.github/workflows/storage-plan.yml@'+ref||
       p.event_name!=='workflow_dispatch'||p.runner_environment!=='github-hosted')return response('closed',403);
  }catch{return response('closed',403)}
  const env=process.env;
  if(env.TM_STORAGE!=='netlify')return response('storage-mode');
  if(!context.site?.id||env.TM_SITE_ID!==context.site.id)return response('site-id');
  if(!env.TM_SUPABASE_URL||!env.TM_DATA_KEY)return response('missing-settings');
  let db,stage='configuration';
  try{
    db=database(env);
    stage='connection';
    if(await db.open(control).get('ready'))return response('already-initialized');
    stage='inventory';
    let empty=true;
    for(const name of scopes){
      const source=getStore({name,consistency:'strong'});
      const target=db.open(name);
      const report=await copyRecords(source,target);
      if(name==='tm-account-v1'&&report.source)empty=false;
      if(report.existing)return response('nonempty-target');
    }
    return response(empty?'no-account-records':'ready');
  }catch(error){
    const codes={UNABLE_TO_VERIFY_LEAF_SIGNATURE:'tls',UNABLE_TO_GET_ISSUER_CERT_LOCALLY:'tls',
      SELF_SIGNED_CERT_IN_CHAIN:'tls',ERR_TLS_CERT_ALTNAME_INVALID:'tls-host',
      '28P01':'role-auth','42501':'role-permissions','42P01':'schema',ENOTFOUND:'dns',
      CONNECT_TIMEOUT:'timeout'};
    return response(Object.hasOwn(codes,error.code)?codes[error.code]:stage);
  }finally{if(db)await db.close().catch(()=>{})}
}
