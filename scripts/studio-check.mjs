import assert from 'node:assert/strict';
import {coordinate,simulate,jobs} from '../src/web/coordination.js';
import {assess} from '../src/web/builder.js';
import {compileConstruction} from '../src/candidate/compiler.js';
assert.equal(Object.keys(jobs).length,8);
for(const name of ['AND','XOR','XNOR','OR','NOR','NAND','NOT']){
  for(const verb of ['Build','生成']){
    const r=await coordinate(verb+' '+name);
    assert.equal(r.mode,'build');
    assert.equal(r.mismatch,-1);
    assert.equal(assess(r.candidate,name).mismatches.length,0);
  }
}
const d={inputs:2,gates:[[2,3],[3,2],[4,5]]};
for(const cmd of ['Optimize my circuit','优化电路']){
  const r=await coordinate(cmd,d);
  assert.equal(r.mode,'improve');
  assert.equal(r.alternativeGates,2);
  assert.equal(simulate(d),simulate(r.candidate));
}
assert.equal((await coordinate('Test 0110',d)).permitted,false);
assert.equal((await coordinate('Test 01',d)).mode,'shape');
assert.throws(()=>simulate({inputs:1,gates:[[2,3]]}));
const cap={inputs:8,gates:compileConstruction('borrow-ripple').gates.map(({a,b})=>[a,b])};
assert.equal(assess(cap,'CAP').matched,256);
assert.equal((await coordinate('Network status',cap,null)).radar,null);
console.log('PASS: 8 jobs, 14 gate requests, optimizer, refusals, 256 cap pairs, absent index');
import {lookup} from '../src/web/coordination.js';
for(const q of ['What does XOR mean?', 'xor', '异或是什么意思']){
  assert.match(lookup(q,false),/Exactly one input/);
  assert.match(lookup(q,true),/11 → 0/);
}
assert.match(lookup('OR',false),/11 → 1/);
console.log('PASS English and Chinese XOR and OR distinction');
import language from '../netlify/functions/language.mjs';
import {readFileSync as readWorker} from 'node:fs';
const uri='https://localhost/api/language-worker.js';
const worker=await language(new Request(uri));
assert.equal(await worker.text(),readWorker(new URL('../src/web/language-worker.js',import.meta.url),'utf8'));
assert.match(worker.headers.get('content-security-policy'),/'wasm-unsafe-eval'/);
assert.doesNotMatch(worker.headers.get('content-security-policy'),/'unsafe-eval'/);
assert.doesNotMatch(readWorker('netlify.toml','utf8'),/unsafe-eval/);
assert.equal((await language(new Request(uri,{method:'POST'}))).status,405);
console.log('PASS scoped worker script, CSP and method');
