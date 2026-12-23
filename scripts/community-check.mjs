import {BlobsServer} from '@netlify/blobs/server';
import {setEnvironmentContext} from '@netlify/blobs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import community from '../netlify/functions/community.mjs';
const directory=await mkdtemp(join(tmpdir(),'studio-blobs-'));
let server;
async function start(){
 server=new BlobsServer({directory});
 const {port}=await server.start();
 const url='http://127.0.0.1:'+port;
 setEnvironmentContext({apiURL:url,edgeURL:url,uncachedEdgeURL:url,siteID:'local',token:'local'});
}
async function request(data,query=''){
 const url='http://localhost';
 const r=await community(new Request(url+'/api/community'+query,data?{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify(data)}:{}));
 return [r.status,await r.json()];
}
try{
 await start();
 assert.deepEqual(await request(),[200,{items:[]}]);
 const design={inputs:2,gates:[[2,3],[2,4],[3,4],[5,6]]};
 const entry={kind:'design',design,share:true};
 assert.equal((await request({...entry,share:false}))[0],400);
 assert.equal((await request(entry))[0],201);
 assert.equal((await request(entry))[0],200);
 assert.equal((await request({kind:'mission',task:'xor',limit:4}))[0],201);
 await server.stop();
 await start();
 const [, {items}]=await request();
 const match=items.find(x=>x.kind==='design');
 const mission=items.find(x=>x.kind==='mission');
 assert.equal(items.length,2);
 assert.equal(match.task,mission.task);
 assert.equal(match.count,mission.limit);
 assert.deepEqual((await request(null,'?id='+match.id))[1].design,design);
 console.log('PASS local Blobs: consent, write, duplicate, mission, restart, match, fork');
}finally{
 await server.stop();await rm(directory,{recursive:true,force:true});
}
