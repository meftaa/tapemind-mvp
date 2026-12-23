import test from 'node:test';
import assert from 'node:assert/strict';
import {assess} from '../src/web/builder.js';
import {appHash,examples,readApp,offlineApp,embedApp} from '../src/web/apps.js';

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
