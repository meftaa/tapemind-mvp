import {randomUUID} from 'node:crypto';
import {cleanWorkspace} from '../../src/web/workspace.js';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200)=>Response.json(body,{headers,status});
function profile({name,bio}){
  if(typeof name!=='string'||name.length>56||typeof bio!=='string'||bio.length>240||
     /[\u0000-\u001f]/.test(name))throw Error();
  return {name:name.trim(),bio:bio.trim()};
}

export function accountHandler(getUser,trustedOrigin,getStore){
  return async req=>{
    const url=new URL(req.url);
    const part=/^\/api\/account\/(workspace|profile)$/.exec(url.pathname)?.[1];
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
      if((req.method==='PUT'||expected!==null)&&expected!==user.id)return reply({error:'session'},401);
      const store=getStore(),key=part+'/'+user.id;
      if(req.method==='GET'){
        const row=await store.get(key,{type:'json'});
        if(part==='profile')return reply({profile:row??{name:'',bio:''}});
        return reply(row??{revision:null,workspace:{draft:null,projects:[]}});
      }
      const text=await req.text();
      if(text.length>(part==='profile'?2048:512000))return reply({error:'size'},413);
      let input,value;
      try{
        input=JSON.parse(text);
        value=part==='profile'?profile(input):cleanWorkspace(input.workspace);
      }catch{return reply({error:'invalid'},400)}
      if(part==='profile'){
        await store.setJSON(key,value);
        return reply({profile:value});
      }
      const current=await store.getWithMetadata(key,{type:'json'});
      if(current&&!current.etag)throw Error();
      if(input.revision!==(current?.data.revision??null))return reply({error:'conflict'},409);
      const next={revision:randomUUID(),workspace:value};
      const result=await store.setJSON(key,next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
      return result.modified?reply(next):reply({error:'conflict'},409);
    }catch{return reply({error:'unavailable'},503)}
  };
}
