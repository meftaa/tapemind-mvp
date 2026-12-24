// Content-addressed, append-only listings. No accounts, prices, files or free-text fields.
import { createHash } from 'node:crypto';
import { storage, paused } from '../lib/storage.mjs';
import { getStore } from '@netlify/blobs';

export const config = { path: '/api/community', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' };
const reply = (data, status=200) => Response.json(data,{status,headers});
const specs = {
  invert:[1,k=>1-k], and:[2,k=>+(k===3)], or:[2,k=>+(k!==0)],
  xor:[2,k=>+(k===1||k===2)], majority:[3,k=>+([3,5,6,7].includes(k))],
  within:[8,k=>+((k&15)<=(k>>4))]
};
const budgets = [1,2,3,4,6,8,12,16,20,24,32,48,64];
const validId = /^[0-9a-f]{64}$/;
function listing(data){
  const {inputs,gates}=data??{};
  if(!Number.isInteger(inputs)||inputs<1||inputs>8||!Array.isArray(gates)||!gates.length||gates.length>64)return;
  const levels=Array(inputs+2).fill(0);
  for(const pair of gates){
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(i=>Number.isInteger(i)&&i>=0&&i<levels.length))return;
    levels.push(1+Math.max(levels[pair[0]],levels[pair[1]]));
  }
  const design={inputs,gates};
  const id=createHash('sha256').update(JSON.stringify(design)).digest('hex');
  const truth=Array.from({length:2**inputs},(_,k)=>{
    const bits=[0,1,...Array.from({length:inputs},(_,i)=>(k>>i)&1)];
    for(const [a,b] of gates)bits.push(1-(bits[a]&bits[b]));
    return bits.at(-1);
  });
  const task=Object.keys(specs).find(key=>{
    const [n,fn]=specs[key];
    return inputs===n&&truth.every((bit,k)=>bit===fn(k));
  })??'other';
  const key=['design',id,inputs,gates.length,levels.at(-1),task].join('/');
  return {key,design,id};
}
function summary(key){
  const [kind,id,n,count,depth,task]=key.split('/');
  if(kind==='mission'&&Object.hasOwn(specs,id)&&budgets.includes(+n))return {kind,task:id,limit:+n};
  if(kind==='design'&&validId.test(id)&&(task==='other'||Object.hasOwn(specs,task))){
    return {kind,id,inputs:+n,count:+count,depth:+depth,task};
  }
}
export default async function community(req){
  const url=new URL(req.url);
  if(!['GET','POST'].includes(req.method))return reply({error:'method'},405);
  try{
    const prod=['tapemind-demo.netlify.app','tapemind.xyz','www.tapemind.xyz'].includes(url.hostname);
    const maintenance=prod&&paused();
    if(maintenance)return maintenance;
    const store=prod?storage('tm-exchange-v1'):getStore({name:'tm-preview-exchange-v1',consistency:'strong'});
    let key,value;
    if(req.method==='POST'){
      if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'origin'},403);
      const body=await req.text();
      if(body.length>2048)return reply({error:'size'},413);
      let input;
      try{input=JSON.parse(body)}catch{return reply({error:'json'},400)}
      if(input?.kind==='design'&&input.share===true){
        const entry=listing(input.design);
        if(!entry)return reply({error:'design'},400);
        key=entry.key;value=entry.design;
      }else if(input?.kind==='mission'&&typeof input.task==='string'&&Object.hasOwn(specs,input.task)&&budgets.includes(input.limit)){
        key='mission/'+input.task+'/'+input.limit;value={task:input.task,limit:input.limit};
      }else return reply({error:'entry'},400);
    }
    const {blobs}=await store.list();
    const items=blobs.map(b=>summary(b.key)).filter(Boolean);
    if(req.method==='GET'){
      if(!url.searchParams.has('id'))return reply({items});
      const id=url.searchParams.get('id');
      if(!validId.test(id))return reply({error:'id'},400);
      const ref=blobs.find(b=>b.key.startsWith('design/'+id+'/'));
      if(!ref)return reply({error:'missing'},404);
      const item=listing(await store.get(ref.key,{type:'json'}));
      if(!item||item.key!==ref.key)return reply({error:'unavailable'},503);
      return reply({design:item.design,id});
    }
    if(blobs.some(b=>b.key===key))return reply({created:false});
    if(key.startsWith('design/')&&items.filter(x=>x.kind==='design').length>=128)return reply({error:'capacity'},409);
    const result=await store.setJSON(key,value,{onlyIfNew:true});
    return reply({created:result.modified},result.modified?201:200);
  }catch{return reply({error:'unavailable'},503)}
}
