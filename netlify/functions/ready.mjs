// Only a short-lived identity for this repository's production release job
// may request this read-only check. No caller-selected keys or customer data.
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {accountStore} from '../lib/session.mjs';
import {database,control,checkReady} from '../lib/storage.mjs';

export const config={path:'/api/ready',rateLimit:{windowLimit:6,windowSize:60,aggregateBy:['ip','domain']}};
const issuer='https://token.actions.githubusercontent.com';
const jwks=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const audience='https://tapemind.xyz/api/ready';
const repo='meftaa/tapemind-mvp',ref='refs/heads/main';
const response=(status,body=null)=>new Response(body,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
async function verify(token){
  const {payload}=await jwtVerify(token,jwks,{
    issuer,audience,algorithms:['RS256'],maxTokenAge:'90s',requiredClaims:['exp','iat']
  });
  return payload;
}
export function readiness({identity=verify,open=accountStore,connect=database,env=process.env}={}){
  return async(req,context)=>{
    const token=req.headers.get('authorization')?.match(/^Bearer ([^ ]{1,8192})$/)?.[1];
    if(req.method!=='POST'||req.url!==audience||!token)return response(404);
    try{
      const p=await identity(token);
      if(p.repository!==repo||p.repository_id!=='1501967371'||p.ref!==ref||
         p.workflow_ref!==repo+'/.github/workflows/parallel-live.yml@'+ref||
         !['push','workflow_dispatch'].includes(p.event_name)||p.runner_environment!=='github-hosted')
        return response(404);
    }catch{return response(404)}
    try{
      await open().get('health/read-only',{type:'json'});
      if(env.TM_STORAGE==='supabase')return response(200,'database-active');
      if(!env.TM_SUPABASE_URL&&!env.TM_DATA_KEY)return response(200,'object-store-only');
      if(!context?.site?.id||env.TM_SITE_ID!==context.site.id)return response(503);
      const db=connect(env);
      try{
        const ready=await db.open(control).get('ready');
        if(ready)await checkReady(db.open,context.site.id);
        return response(200,ready?'database-marker-present':'database-connected');
      }finally{await db.close()}
    }catch{return response(503)}
  };
}
export default readiness();
