import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,X509Certificate} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import postgres from 'postgres';
import {BlobsServer} from '@netlify/blobs/server';
import {getStore} from '@netlify/blobs';
import {migrate} from '../scripts/migrate-supabase.mjs';
import {writeArchive,readArchive} from '../scripts/record-archive.mjs';
import {databaseOptions,scopes,control,storage,checkReady} from '../netlify/lib/storage.mjs';
import {postgresStore} from '../netlify/lib/postgres-store.mjs';
import {createCodec} from '../netlify/lib/record-codec.mjs';
import {saveUsername} from '../netlify/lib/username.mjs';
import {accountHandler} from '../netlify/lib/account.mjs';
import {getUser,trustedOrigin,digest} from '../netlify/lib/session.mjs';
import auth from '../netlify/functions/auth.mjs';
import account from '../netlify/functions/account.mjs';
import community from '../netlify/functions/community.mjs';
const site=randomUUID(),origin='https://tapemind.xyz';
const key=()=>randomBytes(32).toString('base64');

test('secure pooler settings only, explicit opt-in, no fallback on errors',()=>{
  const url='postgresql://tapemind_app.abcdefghijklmnopqrst:s%40fe@aws-0-region.pooler.supabase.com:6543/postgres';
  const options=databaseOptions(url);
  assert.equal(options.password,'s@fe');
  assert.equal(options.ssl.rejectUnauthorized,true);
  const root=new X509Certificate(options.ssl.ca);
  assert.ok(root.ca);
  assert.equal(root.fingerprint256,'80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA');
  assert.equal(options.prepare,false);
  for(const bad of [url+'?sslmode=disable',url.replace('tapemind_app','postgres'),
    url.replace('.com:','.com.evil.org:'),url.replace('6543','5432'),'bad']){
    assert.throws(()=>databaseOptions(bad));
  }
  const open=env=>storage(scopes[0],env,v=>v);
  assert.deepEqual(open({}),{name:scopes[0],consistency:'strong'});
  for(const env of [{TM_STORAGE:'maintenance'},{TM_STORAGE:'other'},{TM_STORAGE:'supabase'},{TM_DATA_KEY:key()}]){
    assert.throws(()=>open(env));
  }
});

test('maintenance suspends all three APIs before any data access',async t=>{
  const before=process.env.TM_STORAGE;
  t.after(()=>{if(before===undefined)delete process.env.TM_STORAGE;else process.env.TM_STORAGE=before});
  process.env.TM_STORAGE='maintenance';
  for(const [handler,path] of [[account,'account/profile'],[account,'account/reviews'],[auth,'auth/session'],[community,'community']]){
    const response=await handler(new Request(origin+'/api/'+path));
    assert.equal(response.status,503);
    assert.equal(response.headers.get('x-tapemind-storage'),'paused');
  }
});

function memory(){
  const values=new Map();
  return name=>{
    if(!values.has(name))values.set(name,new Map());
    const map=values.get(name);
    return {
      async list(){return {blobs:Array.from(map,([key,{etag}])=>({key,etag}))}},
      async getWithMetadata(k){return map.get(k)??null},
      async get(k){return map.get(k)?.data??null},
      async setJSON(k,data,{onlyIfNew}={}){
        if(onlyIfNew&&map.has(k))return {modified:false};
        map.set(k,{data,etag:randomUUID()});
        return {modified:true};
      }
    };
  };
}
test('cross-store conflicts, wrong site and loss of maintenance never authorize cutover',async()=>{
  const source=memory(),target=memory();
  await source(scopes[0]).setJSON('identity/a',{id:'a'});
  await target(scopes[2]).setJSON('unknown',true);
  const opts={source,target,site,archive:source,apply:true,guard:async()=>{}};
  await assert.rejects(migrate(opts),/Unexpected/);
  assert.equal(await target(scopes[0]).get('identity/a'),null);
  const clean=memory();
  let guards=0;
  await assert.rejects(migrate({...opts,target:clean,archive:name=>source(name),guard:async()=>{
    if(++guards===2)throw Error('traffic resumed');
  }}),/traffic resumed/);
  await assert.rejects(checkReady(clean,site));
  await migrate({...opts,target:clean});
  await checkReady(clean,site);
  await assert.rejects(checkReady(clean,randomUUID()));
  await assert.rejects(migrate({...opts,target:clean}),/already initialized/);
});

const url=process.env.TAPEMIND_MIGRATION_TEST_URL;
test('encrypted archive to PostgreSQL preserves session, username, workspace and reviews through edits', {skip:!url},async t=>{
  const cfg=new URL(url);
  assert.equal(cfg.hostname,'127.0.0.1');
  assert.equal(cfg.username,'tapemind_app');
  assert.equal(cfg.search,'');
  const db=postgres(url,{prepare:false,max:1,fetch_types:false});
  const dir=await mkdtemp(join(tmpdir(),'tm-test-'));
  const token=key();
  const server=new BlobsServer({directory:join(dir,'blobs'),token,logger:()=>{}});
  const {port}=await server.start();
  const source=name=>getStore({name,siteID:site,token,consistency:'strong',apiURL:'http://127.0.0.1:'+port});
  t.after(async()=>{await server.stop();await db.end();await rm(dir,{recursive:true,force:true})});
  const rollback=Error('rollback rehearsal');
  await assert.rejects(db.begin(async sql=>{
    const codec=createCodec(key()),target=name=>postgresStore(sql,codec,name);
    const id=digest('google:fixture'),cookie=randomBytes(32).toString('hex');
    const [auth,accounts,exchange]=scopes.map(source);
    await auth.setJSON('identity/'+id,{id,provider:'google',email:'qa@example.org',googleName:'示例'});
    await auth.setJSON('session/'+digest(cookie),{origin,user:{id,provider:'google'},expires:Date.now()+60000});
    await saveUsername(accounts,id,{username:'Test_123'});
    const draft={design:{inputs:2,gates:[[2,3]]},sample:2,target:'NAND',stage:1};
    const projects=['电路测试','বাংলা সার্কিট','English project'].map((name,i)=>({
      ...draft,name,date:new Date().toISOString(),version:i+1,favorite:i===0,pos:[[205,121]]
    }));
    const workspace={draft,projects};
    const revision=randomUUID();
    await accounts.setJSON('workspace/'+id,{workspace,revision});
    const client=open=>{
      const handler=accountHandler(req=>getUser(req,open(scopes[0])),trustedOrigin,()=>open(scopes[1]));
      return (part,value)=>handler(new Request(origin+'/api/account/'+part,{
        method:value?'PUT':'GET',headers:{origin,cookie:'__Host-tm-session='+cookie,'x-tapemind-user':id,'Content-Type':'application/json'},
        body:JSON.stringify(value)
      }));
    };
    const review={name:'পিন পরীক্ষা',chipName:'NAND',design:draft.design,target:draft.target,width:8,
      scenario:{type:'multi',values:[1,null,null,0,1,null,1,1]},samples:[0,1,1,2,255]};
    const original=await client(source)('reviews',{revision:null,review});
    assert.equal(original.status,200);
    const saved=await original.json();
    assert.deepEqual(saved.reviews[0].samples,review.samples);
    await exchange.setJSON('mission/xor/4',{task:'xor',limit:4});
    const file=join(dir,'snapshot'),secret=key();
    await writeArchive(file,createCodec(secret),source,scopes,site);
    await assert.rejects(readArchive(file,createCodec(secret),scopes,'wrong'));
    const archive=await readArchive(file,createCodec(secret),scopes,site);
    const plan=await migrate({source,target,site});
    assert.ok(plan[scopes[1]].missing);
    assert.equal(await target(control).get('ready'),null);
    await migrate({source,target,site,archive,apply:true,guard:async()=>{}});
    await checkReady(target,site);
    const request=client(target);
    assert.deepEqual(await (await request('reviews')).json(),saved);
    const remove={revision:saved.revision,deleteId:saved.reviews[0].id};
    assert.equal((await request('reviews',remove)).status,200);
    assert.equal((await request('reviews',remove)).status,409);
    assert.deepEqual((await (await request('reviews')).json()).reviews,[]);
    assert.deepEqual(await (await client(source)('reviews')).json(),saved);
    assert.equal((await (await request('profile')).json()).profile.username,'test_123');
    assert.equal((await saveUsername(target(scopes[1]),'other',{username:'test_123'})).error,'taken');
    assert.deepEqual(await (await request('workspace')).json(),{workspace,revision});
    assert.equal((await request('workspace',{workspace,revision})).status,200);
    assert.equal((await request('workspace',{workspace,revision})).status,409);
    assert.equal((await accounts.get('workspace/'+id,{type:'json'})).revision,revision);
    throw rollback;
  }),e=>{if(e!==rollback)throw e;return true});
});
