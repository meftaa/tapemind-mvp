import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {monitor} from './monitor.mjs';
import {LIVE_EXAMPLES} from '../../src/core/networks.js';
const row={id:3151,inputs:8,outputs:4,state:0,gates:55,digest:'0x'+'f'.repeat(64)};
const data={block:42,hash:row.digest,chainId:56,processor:LIVE_EXAMPLES[0].processor,
  implementation:'0x'+'a'.repeat(40),sealed:false,factoryPinMatches:false,rows:[row]};
async function options(t){
  const dir=await mkdtemp(join(tmpdir(),'tm-watch-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return {index:0,id:3151,dir,read:async()=>data,log:()=>{}};
}
test('stable baseline persists through drift, hook receives public fields once',async t=>{
  const opts=await options(t);
  assert.equal(await monitor(opts),0);
  let calls=0;
  const drift={...opts,hook:'https://example.invalid/hidden',runs:3,read:async()=>({...data,block:43,sealed:true}),
    post:async(_,req)=>{calls++;assert.equal(req.redirect,'error');assert.equal(req.body.includes('hidden'),false);return {ok:true}}};
  assert.equal(await monitor(drift),2);
  assert.equal(calls,1);
  assert.equal(await monitor(opts),0);
  await assert.rejects(monitor({...drift,post:async()=>({ok:false,status:429})}));
});
test('invalid parameters, incomplete reads and 429 stop without retries',async t=>{
  const opts=await options(t);
  for(const item of [{runs:61},{hook:'http://example.invalid'},{read:async()=>({...data,rows:[]})}])
    await assert.rejects(monitor({...opts,...item}));
  let calls=0;
  await assert.rejects(monitor({...opts,runs:4,read:async()=>{calls++;throw Error('429')}}));
  assert.equal(calls,1);
  let delay;
  await monitor({...opts,runs:2,pause:async ms=>{delay=ms}});
  assert.equal(delay,60000);
});
