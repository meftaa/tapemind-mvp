import test from 'node:test';
import assert from 'node:assert/strict';
import {assess} from '../src/web/builder.js';
import {describeCircuit,appHash,examples,readApp,offlineApp,embedApp} from '../src/web/apps.js';

test('App builder: all 25 distinct designs match their independent reference tables',()=>{
  const rows=examples();
  assert.equal(rows.length,25);
  assert.equal(new Set(rows.map(x=>JSON.stringify(x.design))).size,25);
  for(const item of rows){
    assert.deepEqual(assess(item.design,item.target).mismatches,[]);
    assert.deepEqual(readApp(appHash(item)),item);
  }
});

test('App builder: localized labels, custom links and invalid states',()=>{
  for(const language of [0,1,2])for(const app of examples((...x)=>x[language])){
    assert.equal(app.labels.length,app.target==='CAP'?2:app.design.inputs);
    assert.ok(app.yes&&app.no);
  }
  const current={...examples()[3],id:'custom'};
  assert.deepEqual(readApp(appHash(current)).design,current.design);
  for(const hash of ['#apps?example=limit&sample=256','#apps?example=vote&sample=-1','#apps?example=bad','#apps?example=custom&design=["OR",1,[[4,4]]]']){
    assert.throws(()=>readApp(hash));
  }
});

test('App builder: self-contained exports, escaped labels and sandboxed embeds',()=>{
  const example=examples()[0];
  example.title='</title><script>alert(1)</script>';
  const html=offlineApp(example);
  assert.equal((html.match(/<script>/g)??[]).length,1);
  assert.match(html,/LOCAL ONLY — NOT TAPED OUT/);
  assert.doesNotMatch(html,/https?:|fetch\(/);
  assert.match(embedApp(example),/sandbox="allow-scripts" srcdoc="&lt;/);
});

test('home descriptions open validated apps in all three languages',()=>{
  for(const [text,op,n] of [['生成异或门','XOR',2],['Build 4-input AND','AND',4],['৮ ইনপুট NAND গেট','NAND',8],['非门','NOT',1],['同或门','XNOR',2],['多数表决','MAJ',3]]){
    const item=readApp(describeCircuit(text));
    assert.equal(item.target,op);
    assert.equal(item.design.inputs,n);
    assert.deepEqual(assess(item.design,op).mismatches,[]);
  }
  for(const text of ['上限 10','সীমা ১০','Allow up to 10'])
    assert.equal(readApp(describeCircuit(text)).sample,168);
  for(const text of ['','9-input OR','XOR AND','2-input NOT','Limit 16','unknown'])
    assert.equal(describeCircuit(text),null);
});
