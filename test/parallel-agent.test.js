import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDraft} from '../src/web/builder.js';
import {extendInputs,reviewChip} from '../src/web/parallel-core.js';
import {askReviewer} from '../src/web/parallel-agent.js';

function summary(scenario={type:'flip',index:0},samples=null,detail=initialDraft()){
  return {...reviewChip(detail,scenario,samples),scenario,sampled:samples!==null,
    inputs:detail.design.inputs,gateCount:detail.design.gates.length};
}

function stub(t,fn){
  const saved=globalThis.fetch;
  globalThis.fetch=fn;
  t.after(()=>{globalThis.fetch=saved});
}

test('default review never calls a remote model and uses real changed rows',async t=>{
  stub(t,()=>assert.fail('unexpected request'));
  const first=await askReviewer({summary:summary(),question:'Why?'});
  assert.match(first,/4\/4.*A=0, B=0.*0 → 1/);
  const replay=summary({type:'pin',index:1,value:0},[0,0,2]);
  assert.match(await askReviewer({summary:replay,question:'Predict impact'}),/1\/3.*1 to 0.*Future/);
  assert.match(await askReviewer({summary:replay,question:'Which input?'}),/4\/4/);
  assert.match(await askReviewer({summary:replay,question:'Does it match the target?'}),/4\/4.*2\/4/);
  assert.match(await askReviewer({summary:replay,question:'Delay?'}),/3 NAND levels.*physical/);
  assert.match(await askReviewer({summary:replay,question:'optimize'}),/All 4 gates/);
});

test('handles unused gates, missing rules, fixed input and three languages',async()=>{
  const s=summary({type:'pin',index:1,value:0},null,{design:{inputs:2,gates:[[2,3],[2,2]]}});
  assert.match(await askReviewer({summary:s,question:'improve'}),/G1.*Choose a target/);
  assert.match(await askReviewer({summary:s,question:'输入 B',language:'zh'}),/本地分析.*0\/4/);
  assert.match(await askReviewer({summary:s,question:'ইনপুট A',language:'bn'}),/স্থানীয় বিশ্লেষণ.*4\/4/);
  assert.match(await askReviewer({summary:s,question:'input H'}),/2 inputs/);
});

test('online choice sends only the question and whitelisted metrics',async t=>{
  const s=summary({type:'compare',design:{inputs:2,gates:[[2,3]]}});
  s.secret='dontsend';
  let captured;
  stub(t,async(url,opts)=>{
    captured={url,opts};
    return Response.json({provider:'qwen',answer:'Test a fixed input before editing the wiring.'});
  });
  const answer=await askReviewer({summary:s,question:'How can I compare?',cloud:true});
  assert.match(answer,/Local analysis.*1\/4/);
  assert.match(answer,/AI suggestion.*Test a fixed input/);
  assert.equal(captured.url,'/api/generate');
  assert.equal(captured.opts.credentials,'omit');
  assert.equal(captured.opts.redirect,'error');
  const body=JSON.parse(captured.opts.body);
  assert.equal(body.provider,'qwen');
  assert.equal(body.mode,'answer');
  assert.match(body.prompt,/How can I compare/);
  assert.doesNotMatch(captured.opts.body,/dontsend|signals|rows|scenario|\[|A=0/);
});

test('provider failures and unsupported claims retain the verified numbers',async t=>{
  const responses=[new Response('Unavailable',{status:503}),Response.json({provider:'qwen',answer:'This always gives 42%.'}),
    Response.json({provider:'qwen',answer:'<script>alert()</script>'})];
  stub(t,async()=>responses.shift());
  const request={summary:summary(),question:'What changed?',cloud:true};
  for(let i=0;i<3;i++)assert.match(await askReviewer(request),/4\/4.*\nNo usable online/);
  assert.equal(responses.length,0);
  assert.match(await askReviewer({...request,question:'Password is abcde'}),/Nothing sent/);
  assert.match(await askReviewer({...request,question:'a '.repeat(450)}),/Nothing sent/);
});

test('abort cancels pending online review without an obsolete result',async t=>{
  const controller=new AbortController();
  stub(t,(_,opts)=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason))));
  const request=askReviewer({summary:summary(),question:'What changed?',cloud:true,signal:controller.signal});
  controller.abort();
  await assert.rejects(request,{name:'AbortError'});
});

test('probes gate signals and exact or partial input conditions in the current replay',async()=>{
  const s=summary({type:'pin',index:1,value:0},[0,0,2]);
  const ask=question=>askReviewer({summary:s,question});
  assert.match(await ask('A=0 B=1'),/1\/1.*1 → 0/);
  assert.match(await ask('A=0'),/1\/3/);
  assert.match(await ask('G4'),/high in 1\/3.*changes in 1 row/);
  assert.match(await ask('G7'),/Choose G1 through G4/);
  assert.match(await ask('A=1'),/No replayed rows/);
  assert.match(await ask('A=0 A=1'),/one value per pin/);
});

test('selected case follows changing wires and compares distinct output NANDs',async()=>{
  const {design}=initialDraft();
  const trace=(scenario,position=1)=>askReviewer({summary:{...summary(scenario),design,position},question:'Trace this case'});
  assert.match(await trace({type:'pin',index:0,value:0}),/Case 2.*A=1, B=0\nOutput 1 → 0.*\n.*A \(1→0\) → G2 \(0→1\) → G4 \(1→0\)/);
  assert.match(await trace({type:'pin',index:0,value:0},0),/already matches/);
  assert.match(await trace({type:'gate',index:3,value:0}),/path · G4 \(1→0\)/);
  assert.match(await trace({type:'compare',design:{inputs:2,gates:[[2,3]]}},0),/Original · G4 = NAND\(1, 1\) = 0\nOther design · G1 = NAND\(0, 0\) = 1/);
  assert.match(await askReviewer({summary:summary(),question:'Verify my chip'}),/baseline matches/);
});

test('verification pinpoints a real target mismatch outside the historical sample',async()=>{
  const s=summary({type:'flip',index:0},[1,2],{target:'XOR',design:{inputs:2,gates:[[2,3]]}});
  assert.deepEqual(s.firstMismatch,{k:0,expected:0,actual:1});
  assert.match(await askReviewer({summary:s,question:'Verify my chip'}),/A=0, B=0.*Expected 0, got 1/);
});

test('multi-pin reviewer separates cancelled changes from changed paths and individual releases',async t=>{
  stub(t,()=>assert.fail('unexpected request'));
  const s={...summary({type:'multi',values:[1,1]}),design:initialDraft().design,position:0};
  const ask=question=>askReviewer({summary:s,question});
  assert.match(await ask('Trace this case'),/A 0→1, B 0→1.*unchanged/);
  s.position=1;
  assert.match(await ask('Trace this case'),/B \(0→1\).*G4/);
  assert.match(await ask('Release one pin'),/A · 2\/4.*B · 2\/4/);
});

test('what-if reruns keep existing holds, history weights and user settings intact',async()=>{
  const s={...summary({type:'multi',values:[1,null]},[0,0,1,3]),design:initialDraft().design};
  const ask=(question,language)=>askReviewer({summary:s,question,language});
  assert.match(await ask('What if B=1?'),/A=1, B=1.*High output in 0\/4.*current test 3\/4.*original 1\/4/);
  assert.match(await ask('What if A=0 and B=1.'),/High output in 4\/4.*current test 1\/4.*original 3\/4/);
  assert.match(await ask('如果 B=1 呢？','zh'),/高电平输出 0\/4/);
  assert.match(await ask('যদি B=১ হয়?','bn'),/আউটপুট ১ হয়েছে 0\/4/);
  assert.match(await ask('B=1'),/0\/1 matching row/);
  assert.deepEqual(s.scenario.values,[1,null]);
  assert.equal(s.afterOn,3);
  for(const q of ['What if A=00?','What if H=1?','What if A=1 B=2?', 'What if B=1 B=0?']){
    assert.match(await ask(q),/Set each pin/);
  }
});

test('A through H what-if compares both scenarios across the complete truth table',async()=>{
  const detail=extendInputs(initialDraft(),8);
  const s={...summary({type:'multi',values:[1,null,1,null,null,null,null,1]},null,detail),design:detail.design};
  const ask=question=>askReviewer({summary:s,question});
  assert.match(await ask('What if H=0?'),/A=1, C=1, H=0.*current test 256\/256.*original 128\/256/);
  assert.match(await ask('What if A=0 H=0?'),/A=0, C=1, H=0.*current test 0\/256.*original 128\/256/);
});

test('online reviewer exposes measured results first and sends only aggregate preview statistics',async t=>{
  const s={...summary({type:'multi',values:[1,null]},[0,0,1,3]),design:initialDraft().design};
  let pending,body;
  stub(t,async(_,opts)=>{
    body=JSON.parse(opts.body);
    return Response.json({provider:'qwen',answer:'Try releasing a held input and checking the output.'});
  });
  const result=await askReviewer({summary:s,question:'What if B=1?',cloud:true,onLocal:text=>{pending=text}});
  assert.match(pending,/High output in 0\/4/);
  assert.ok(result.startsWith(pending+'\nAI suggestion'));
  assert.match(body.prompt,/2 held, 1 distinct test inputs.*Output changed 1\/4.*high count 1 to 0/);
  assert.doesNotMatch(body.prompt,/A=|signals|releaseChanges|\[/);
  assert.ok(body.prompt.length<=500);
});

test('reviewer handles service limits and protects private input and untrusted service errors',async t=>{
  let calls=0;
  const results=[new Response('',{status:429}),Response.json({error:'timeout'},{status:503}),
    Response.json({error:'internal-message'},{status:503}),Response.json({provider:'qwen',answer:'Try ３ times.'})];
  stub(t,async()=>{calls++;return results.shift()});
  const ask=question=>askReviewer({question,summary:summary(),cloud:true});
  for(const q of ['Authorization: Bearer value','client_secret=demo','postgresql://db','me@example.com']){
    assert.match(await ask(q),/Nothing sent/);
  }
  assert.equal(calls,0);
  assert.match(await ask('Review'),/4\/4.*\nOnline AI is busy/);
  assert.match(await ask('Review'),/4\/4.*\nOnline AI timed out/);
  assert.doesNotMatch(await ask('Review'),/internal-message/);
  assert.match(await ask('Review'),/No usable online/);
  assert.equal(calls,4);
});
