// Non-mutating check for the deployed account store. Only probe a fixed,
// unused key. No request-supplied keys, account data, URLs or diagnostics.
import {accountStore,trustedOrigin} from '../lib/session.mjs';

export const config={path:'/api/ready',rateLimit:{windowLimit:6,windowSize:60,aggregateBy:['ip','domain']}};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export function readiness(open,category){
  let pending,until=0;
  return async req=>{
    const url=new URL(req.url);
    if(req.method!=='GET'||url.pathname!=='/api/ready'||url.search||!trustedOrigin(url))
      return new Response(null,{status:404,headers});
    try{
      if(!pending||until<Date.now()){
        until=Date.now()+15000;
        pending=Promise.resolve().then(()=>open().get('health/read-only',{type:'json'})).then(()=>true);
      }
      await pending;
      return Response.json({storage:category()==='supabase'?'database':'object-store'},{headers});
    }catch{
      return new Response(null,{status:503,headers});
    }
  };
}
export default readiness(accountStore,()=>process.env.TM_STORAGE);
