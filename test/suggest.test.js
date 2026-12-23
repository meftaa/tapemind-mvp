import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedRoute,generateCircuit} from '../src/web/suggest.js';
import {readApp} from '../src/web/apps.js';
test('accepted AI operations round trip and match every reference row',()=>{
  for(const op of ['AND','OR','XOR','NAND','NOR','XNOR']){
    for(let n=2;n<=8;n++){
      const item=readApp(checkedRoute(op+' '+n,n+'-input '+op));
      assert.equal(item.target,op);
      assert.equal(item.design.inputs,n);
    }
  }
  for(let n=0;n<=15;n++)assert.equal(readApp(checkedRoute('LIMIT '+n,'Limit '+n)).sample,16*n+8);
  assert.equal(readApp(checkedRoute('NOT 1','NOT')).target,'NOT');
  assert.equal(readApp(checkedRoute('MAJ 3','多数表决')).target,'MAJ');
});
test('invalid or conflicting proposals cannot open an app',()=>{
  for(const spec of ['OR 2','XOR 8','XOR 9','LIMIT 50','XOR 2; alert(1)',null])
    assert.throws(()=>checkedRoute(spec,'XOR গেট'));
  assert.throws(()=>checkedRoute('LIMIT 11','上限 10'));
});

test('all example chips resolve locally in all three languages',async()=>{
  for(const [spec,...examples] of [['XOR 2','XOR gate','异或门','XOR গেট'],['AND 4','4-input AND','4 输入与门','৪ ইনপুট AND'],['LIMIT 10','Limit 10','上限 10','সীমা ১০']]){
    for(const prompt of examples){
      const r=await generateCircuit(prompt,undefined,new AbortController().signal,false,()=>assert.fail());
      assert.equal(r.route,checkedRoute(spec,prompt));
    }
  }
});
test('automatic selection preserves rejections and falls back only on availability errors',async()=>{
  const controller=new AbortController(),calls=[];
  let reason='capacity';
  const ask=async(prompt,p)=>{
    calls.push(p);
    if(p==='groq')throw Error(reason);
    return {route:checkedRoute('AND 2',prompt),spec:'AND 2'};
  };
  const run=p=>generateCircuit(p,undefined,controller.signal,true,ask);
  assert.equal((await run('XOR gate')).route,checkedRoute('XOR 2','XOR gate'));
  assert.equal((await run('both switches on')).spec,'AND 2');
  assert.deepEqual(calls,['groq','groq','openrouter']);
  for(reason of ['conflict','invalid','request','limit'])await assert.rejects(run('both switches on'),{message:reason});
  reason='unavailable';
  controller.abort();
  await assert.rejects(run('XOR gate'));
  assert.equal(calls.filter(x=>x==='openrouter').length,1);
});
