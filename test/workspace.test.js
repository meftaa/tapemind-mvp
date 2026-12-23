import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshot} from '../src/web/projects.js';
import {readIndex} from '../src/web/radar.js';
const circuit={design:{inputs:2,gates:[[2,3]]},target:'NAND',sample:2};
test('saved project snapshots detach from edits and preserve the local label',()=>{
 const input=structuredClone(circuit),r=snapshot(input);
 input.design.gates[0][0]=1;
 assert.deepEqual(r.design,circuit.design);
 assert.equal(r.stage,'LOCAL ONLY — NOT TAPED OUT');
});
test('projects reject invalid gates and out-of-range samples',()=>{
 for(const sample of [-1,4,3.2])assert.throws(()=>snapshot({...circuit,sample}));
 assert.throws(()=>snapshot({...circuit,design:{inputs:2,gates:[[2,4]]}}));
});
test('historic read refuses an RPC that substitutes the head for the requested block',async()=>{
 const calls=[];
 const fetch=async(_,options)=>{
  const {method,id,params}=JSON.parse(options.body);
  calls.push([method,params]);
  return Response.json({jsonrpc:'2.0',id,result:method==='eth_chainId'?'0x38':{number:'0xa',timestamp:'0x123',hash:'0x'+'f'.repeat(64)}});
 };
 await assert.rejects(readIndex(0,[1],null,fetch,9));
 assert.deepEqual(calls.at(-1),['eth_getBlockByNumber',['0x9',false]]);
});
test('draft layouts round-trip safely and legacy projects still load',()=>{
  const input={...circuit,pos:[[183.5,72]]};
  const saved=snapshot(input);
  input.pos[0][0]=233;
  assert.deepEqual(snapshot(JSON.parse(JSON.stringify(saved))).pos,[[183.5,72]]);
  for(const pos of [undefined,[],[[0,0]],[[NaN,80]],[[1e9,45]],['bad']]){
    assert.deepEqual(snapshot({...circuit,pos}),snapshot(circuit));
  }
});
