// Loopback-only integration fixture. No external auth, data, secrets or persistent sessions.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {handleAuth} from '../../netlify/functions/auth.mjs';
import {getUser,trustedOrigin} from '../../netlify/lib/session.mjs';
import {accountHandler} from '../../netlify/lib/account.mjs';

// Fetch only public assets. Cookies, API calls and test accounts never leave loopback.
const deployed=process.env.QA_PUBLIC_ASSETS==='true';
const cache=new Map();
async function asset(file){
  if(!deployed)return readFile('public'+file);
  if(cache.has(file))return cache.get(file);
  const response=await fetch('https://tapemind.xyz'+(file==='/index.html'?'/':file),{redirect:'error'});
  if(!response.ok)throw Error('Missing deployed asset');
  const data=Buffer.from(await response.arrayBuffer());
  cache.set(file,data);
  return data;
}
if(deployed && (await asset('/assets/revision.txt')).toString().trim()!==process.env.GITHUB_SHA){
  throw Error('Deployment revision mismatch');
}
const rows=new Map();
let version=0;
const store={
  async get(key){return rows.get(key)?.data},
  async getWithMetadata(key){return rows.get(key)},
  async delete(key){rows.delete(key)},
  async setJSON(key,data,{onlyIfMatch,onlyIfNew}={}){
    if((onlyIfNew&&rows.has(key))||(onlyIfMatch&&rows.get(key)?.etag!==onlyIfMatch))return {modified:false};
    rows.set(key,{data,etag:String(++version)});
    return {modified:true};
  }
};
const account=accountHandler(req=>getUser(req,store),trustedOrigin,()=>store);
const deps={open:()=>store,accounts:()=>store,env:{GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture'},
  request:async (url,options)=>{
    if(url.endsWith('/token'))return Response.json({access_token:options.body.get('code')});
    const second=options.headers.Authorization==='Bearer second';
    return Response.json({name:'Alex Chen',picture:'https://example.invalid/not-loaded',sub:options.headers.Authorization.slice('Bearer '.length),email:second?'second@example.com':'alex@example.com',email_verified:true});
  }};
const server=createServer(async(req,res)=>{
  try{
    if(req.headers.host!=='127.0.0.1:'+server.address().port)throw Error();
    const url=new URL(req.url,'http://'+req.headers.host);
    const path=url.pathname;
    if(path.startsWith('/api/auth/')||path.startsWith('/api/account/')){
      const body=['POST','PUT'].includes(req.method)?req:undefined;
      const request=new Request(url,{method:req.method,headers:req.headers,body,duplex:'half'});
      const out=path.startsWith('/api/auth/')?await handleAuth(request,deps):await account(request);
      const headers=Object.fromEntries(out.headers);
      headers['set-cookie']=out.headers.getSetCookie();
      // Keep the entire simulated redirect chain on loopback. A page route
      // cannot reliably intercept the second hop of an HTTP redirect.
      if(deployed && path==='/api/auth/google'){
        const google=new URL(headers.location);
        const params=google.searchParams;
        const locale=req.headers.cookie?.match(/(?:^|; )qaLocale=(en|zh|bn)(?:;|$)/)?.[1];
        if(!locale||google.origin!=='https://accounts.google.com'||params.get('scope')!=='openid email profile'||
          params.get('redirect_uri')!==url.origin+'/api/auth/callback'||!params.get('state'))throw Error('Invalid OAuth fixture');
        headers.location='/api/auth/callback?'+new URLSearchParams({code:'subject-'+locale,state:params.get('state')});
      }
      if(deployed && (out.status>=500||headers.location==='/?account=error'))console.error('::error::Fixture auth or storage failed '+path+' '+out.status);
      res.writeHead(out.status,headers);
      return res.end(await out.text());
    }
    if(path==='/api/community')return res.end('{"items":[]}');
    if(path==='/examples/specs/spend-cap.json')return res.end(await asset(path));
    if(path!=='/'&&!/^\/assets\/[a-zA-Z0-9_.-]+$/.test(path))throw Error();
    const file=path==='/'?'/index.html':path;
    const data=path==='/' && req.headers.cookie?.includes('qaSource=1')?await readFile('src/web/studio.html'):await asset(file);
    res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.webm':'video/webm'}[extname(file)]||'application/octet-stream'});
    res.end(data);
  }catch(error){
    if(deployed)console.error('::warning::Fixture request failed '+new URL(req.url,'http://localhost').pathname.replace(/[^a-zA-Z0-9./_-]/g,'')+' '+error.name);
    res.writeHead(404);res.end()
  }
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
