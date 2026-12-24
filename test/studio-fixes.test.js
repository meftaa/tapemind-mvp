import {snapshotText} from '../src/web/snapshot-text.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeCircuit} from '../src/web/apps.js';
import {limitHint,parseLimit,ruleGuidance} from '../src/web/rules.js';
import {circuitMessages,reviewAnswer} from '../src/web/circuit-context.js';
import {publicArena,publicSpendCap} from '../src/web/public-sandbox.js';
import {jobs,lookup} from '../src/web/coordination.js';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

test('spending commands are bounded and anchored',()=>{
  for(const q of ['Allow spending up to 10','Allow spending up to ten','Allow spending up to 10.','Limit 10','上限 10','সীমা ১০','Spending cap: TEN!']){
    assert.equal(describeCircuit(q),'#apps?example=limit&sample=168');
  }
  for(const q of ['Limit nuts','Allow spending up to 20','Allow spending up to 10 per day','Is it safe to allow spending up to 10?'])assert.equal(describeCircuit(q),null);
  assert.equal(parseLimit('limit zero').value,0);
  assert.equal(parseLimit('limit fifteen').value,15);
  assert.match(limitHint('Allow spending up to 20','en'),/0 to 15/);
  assert.match(limitHint('Allow spending up to 10 per day','en'),/stored spending history/);
});

test('full and single-sentence instructions never become answers',()=>{
  for(const lang of ['en','zh','bn']){
    const system=circuitMessages('?',lang)[0].content;
    for(const text of [system,...system.split(/[.。।]/).filter(Boolean),'Teach electronics in English. Ask for missing information.']){
      assert.equal(reviewAnswer('?',lang,text),null);
      assert.equal(reviewAnswer('?',lang,'Answer. '+text.toUpperCase()),null);
    }
    const normal={en:'A resistor limits current.',zh:'电阻限制电流。',bn:'রোধ বিদ্যুৎ প্রবাহ সীমিত করে।'}[lang];
    assert.equal(reviewAnswer('?',lang,normal),normal);
  }
});

test('public workbench verifies both candidates and guards the full domain in-browser',async()=>{
  const report=await publicArena();
  assert.equal(report.status,'ARENA_COMPARISON_COMPLETE');
  assert.equal(report.candidates.length,2);
  assert.ok(report.candidates.every(c=>c.passed));
  for(let a=0;a<16;a++)for(let c=0;c<16;c++){
    const r=publicSpendCap(String(a),String(c));
    assert.equal(r.nandAllow,Number(a<=c));
    assert.ok(r.agree);
    assert.equal(r.gateCount,20);
  }
  for(const n of ['', '1.5','1e1','-1','16']){
    assert.equal(publicSpendCap(n,'10').allow,0);
    assert.equal(publicSpendCap('5',n).allow,0);
  }
});

test('rule guidance separates supplied predicates from actions and safety judgments',()=>{
  const refund=ruleGuidance('Allow a refund when the order is delivered and not older than 7 days');
  assert.ok(refund.and);
  assert.match(refund.message,/delivered · within 7 days/);
  assert.match(refund.message,/supply the time check from stored dates/);
  assert.equal(ruleGuidance('Approve if verified or eligible').and,false);
  assert.ok(ruleGuidance('Allow access if verified and registered').and);
  assert.match(ruleGuidance('Is it safe to allow spending up to 10?').message,/cannot judge/);
  for(const input of ['Allow spending up to 10','What is a logic rule?','XOR'])assert.equal(ruleGuidance(input),null);
});

test('Bangla Copilot tasks route to the verified workflows',()=>{
  for(const [q,mode] of [['আমার সার্কিট বিশ্লেষণ করুন','inspect'],['তৈরি করুন XOR','build'],['যাচাই করুন 0110','test'],['সার্কিট সরল করুন','improve'],['নেটওয়ার্কের অবস্থা','index']]){
    assert.equal(jobs.planner(q).mode,mode);
  }
  assert.match(lookup('XOR',false,true),/একটি ইনপুট/);
});


test('five simultaneous questions on one warm function return one answer and four capacity responses',async()=>{
  // Exercise the real busy flag, cleanup, validation and HTTP mapping without model downloads.
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replace(/^import .*$/gm,'');
  const runtime=read('inference/respond.mjs').replace('export async','async');
  const context={getSequence(){},dispose(){}};
  const respond=vm.runInNewContext(runtime+'\nweights=async()=>{}; respond',{
    join,tmpdir,AbortSignal,AbortController,circuitMessages,reviewAnswer,
    getLlama:async()=>({loadModel:async()=>({createContext:async()=>context})}),
    LlamaChatSession:class{async promptWithMeta(){return {responseText:'A resistor limits current.'}}}
  });
  const handler=read('netlify/functions/generate.mjs').replace('export const','const')
    .replace('export default async','async').replace('const {respond}=await import(runtime.href);','');
  const generate=vm.runInNewContext(handler+'\ngenerate',{respond,URL,Response,process:{cwd:()=>'/test'}});
  const origin='https://tapemind.xyz';
  const send=i=>generate(new Request(origin+'/api/generate',{method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({provider:'qwen',mode:'answer',prompt:'How does resistor R'+i+' work?'})}));
  const responses=await Promise.all([1,2,3,4,5].map(send));
  assert.deepEqual(responses.map(r=>r.status),[200,503,503,503,503]);
  for(const response of responses.slice(1))assert.equal((await response.json()).error,'capacity');
  assert.equal((await send(6)).status,200);
});

test('Bangla Radar display preserves warning values, original data and other locales',()=>{
  const data={factoryPinMatches:false,sealed:false,rows:[{inputs:2,gates:4}]};
  const original=JSON.stringify(data,null,2);
  const text=snapshotText(data,'bn');
  assert.match(text,/সিল করা হয়েছে": "না"/);
  assert.match(text,/গেট": 4/);
  for(const lang of ['en','zh'])assert.equal(snapshotText(data,lang),original);
  assert.equal(JSON.stringify(data,null,2),original);
});
