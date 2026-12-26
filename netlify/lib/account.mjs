import {migrateProfile,saveUsername} from './username.mjs';
import {reviewOperation,updateReviews} from './reviews.mjs';
import {randomUUID} from 'node:crypto';
import {cleanWorkspace} from '../../src/web/workspace.js';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200)=>Response.json(body,{headers,status});
export function accountHandler(getUser,trustedOrigin,getStore){
  return async req=>{
    const url=new URL(req.url);
    const part=/^\/api\/account\/(workspace|profile|reviews)$/.exec(url.pathname)?.[1];
    if(!part||url.search)return reply({error:'path'},404);
    if(!['GET','PUT'].includes(req.method))return reply({error:'method'},405);
    if(!trustedOrigin(url)||(req.method==='PUT'&&
        (req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')))
      return reply({error:'origin'},403);
    try{
      const user=await getUser(req);
      if(!user)return reply({error:'session'},401);
      // The session alone selects storage. Reject writes from tabs left open across login changes.
      const expected=req.headers.get('x-tapemind-user');
      if((req.method==='PUT'||part==='reviews'||expected!==null)&&expected!==user.id)return reply({error:'session'},401);
      const store=getStore(),key=part+'/'+user.id;
      if(req.method==='GET'){
        if(part==='profile')return reply({profile:await migrateProfile(store,user.id)??{username:'',nextChangeAt:null}});
        const row=await store.get(key,{type:'json'});
        if(part==='reviews')return reply(row??{revision:null,reviews:[]});
        return reply(row??{revision:null,workspace:{draft:null,projects:[]}});
      }
      const text=await req.text();
      if(part==='reviews'&&Buffer.byteLength(text)>65536)return reply({error:'size'},413);
      if(text.length>(part==='profile'?2048:512000))return reply({error:'size'},413);
      let input,value;
      try{
        input=JSON.parse(text);
        if(part==='workspace')value=cleanWorkspace(input.workspace);
        if(part==='reviews')value=reviewOperation(input);
      }catch{return reply({error:'invalid'},400)}
      if(part==='profile'){
        const {status=200,...result}=await saveUsername(store,user.id,input);
        return reply(result,status);
      }
      const current=await store.getWithMetadata(key,{type:'json'});
      if(current&&!current.etag)throw Error();
      if(input.revision!==(current?.data.revision??null))return reply({error:'conflict'},409);
      const changes=part==='reviews'?updateReviews(current?current.data.reviews:[],value):{workspace:value};
      if(changes.error)return reply(changes,changes.error==='limit'?422:409);
      const next={revision:randomUUID(),...changes};
      const result=await store.setJSON(key,next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
      return result.modified?reply(next):reply({error:'conflict'},409);
    }catch{return reply({error:'unavailable'},503)}
  };
}
