import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDraft,assess} from '../src/web/builder.js';
import {examples} from '../src/web/apps.js';
import {parseSamples,reviewChip,generateSamples,sampleCSV,extendInputs} from '../src/web/parallel-core.js';

const xor=initialDraft();
const nand={inputs:2,gates:[[2,3]]};

test('Parallel Reality: every app example agrees with the builder for all input toggles',()=>{
  for(const app of examples()){
    const {design,target}=app;
    const {outputs,total}=assess(design,target);
    for(let index=0;index<design.inputs;index++){
      const r=reviewChip(app,{type:'flip',index});
      assert.equal(r.matches,total);
      assert.equal(r.total,total);
      assert.equal(r.sensitivity[index],r.changed);
      assert.equal(r.rises,r.falls);
      assert.equal(r.beforeOn,r.afterOn);
      assert.equal(r.alternativeMatches,total-r.changed);
      for(const {k,altK,a,b,signalsA,signalsB} of r.rows){
        assert.equal(a,Number(outputs[k]));
        assert.equal(b,Number(outputs[altK]));
        assert.equal(altK,k^(1<<index));
        assert.equal(signalsA[index+2],(k>>index)&1);
        assert.equal(signalsB[index+2],1-signalsA[index+2]);
      }
    }
  }
});

test('Parallel Reality: tied inputs and gate faults propagate through the physical fanout',()=>{
  const saved=structuredClone(xor);
  const r=reviewChip(xor,{type:'gate',index:0,value:0});
  assert.equal(r.depth,3);
  assert.deepEqual(r.unused,[]);
  assert.deepEqual(r.sensitivity,[4,4]);
  assert.equal(r.falls,2);
  assert.equal(r.rises,0);
  assert.equal(r.alternativeMatches,2);
  assert.deepEqual(r.rows[1].signalsA,[0,1,1,0,1,0,1,1]);
  assert.deepEqual(r.rows[1].signalsB,[0,1,1,0,0,1,1,0]);
  const tied=reviewChip({design:{inputs:1,gates:[[2,2],[3,3]]}},{type:'gate',index:0,value:1});
  assert.equal(tied.afterOn,0);
  assert.equal(tied.changed,1);
  assert.deepEqual(xor,saved);
});

test('Parallel Reality: replay keeps duplicate observations separate from exhaustive checks',()=>{
  const r=reviewChip(xor,{type:'pin',index:1,value:1},[0,1,1,1,2]);
  assert.deepEqual(r.rows.map(row=>row.altK),[2,3,3,3,2]);
  assert.equal(r.total,5);
  assert.equal(r.totalCases,4);
  assert.equal(r.beforeOn,4);
  assert.equal(r.afterOn,2);
  assert.equal(r.changed,4);
  assert.equal(r.rises,1);
  assert.equal(r.falls,3);
  assert.equal(r.matches,4);
  assert.equal(r.alternativeMatches,2);
  assert.deepEqual(r.sensitivity,[4,4]);
});

test('Parallel Reality: custom circuit version comparison reports exact witnesses',()=>{
  const ref={design:nand,target:'XOR'};
  const r=reviewChip(ref,{type:'compare',design:xor.design});
  assert.equal(r.matches,3);
  assert.equal(r.alternativeMatches,4);
  assert.equal(r.rows[0].signalsB.length,xor.design.gates.length+4);
  assert.deepEqual(r.rows.filter(row=>row.changed).map(row=>row.k),[0]);
  const same=reviewChip(ref,{type:'compare',design:nand});
  assert.equal(same.changed,0);
});

test('Parallel Reality: inactive gates, no target and constants never imply a perfect match',()=>{
  const chip={design:{inputs:2,gates:[[2,3],[0,1]]}};
  const r=reviewChip(chip,{type:'gate',index:0,value:1});
  assert.equal(r.changed,0);
  assert.equal(r.beforeOn,4);
  assert.equal(r.matches,null);
  assert.equal(r.alternativeMatches,null);
  assert.equal(r.expectedDefined,false);
  assert.deepEqual(r.unused,[0]);
  assert.deepEqual(r.sensitivity,[0,0]);
});

test('Parallel Reality: CSV columns always start at A = bit 0, with or without headers',()=>{
  assert.deepEqual(parseSamples('\uFEFFA,B,C\r\n1,0,0\r\n0,0,1\r\n1,0,0\r\n',3),[1,4,1]);
  assert.deepEqual(parseSamples('  "a" , b \n"1", 0 \n0,1',2),[1,2]);
  assert.deepEqual(parseSamples('0\n1\n0',1),[0,1,0]);
  assert.deepEqual(parseSamples(' [255, 3, 0, 3] ',8),[255,3,0,3]);
  assert.deepEqual(parseSamples('0,0,0,0,0,0,0,1',8),[128]);
});

test('Parallel Reality: malformed designs, narrow alternatives, bad interventions or rows stop analysis',()=>{
  for(const s of [
    {type:'pin',index:0,value:2},{type:'gate',index:4,value:1},{type:'gate',index:-1,value:0},
    {type:'pin',index:0,value:'1'},{type:'flip',index:2},{type:'flip',index:0.5},
    {type:'compare',design:{inputs:1,gates:[[2,2]]}},
    {type:'compare',design:{inputs:2,gates:[[4,4]]}},{type:'other'},null
  ])assert.throws(()=>reviewChip(xor,s));
  for(const text of ['A,B','0,0,0','B,A\n1,0','1,','0,2','1,=3','[]','[1,4]','[0.1]','["1"]','\n','1'.repeat(1024*1024+1)]){
    assert.throws(()=>parseSamples(text,2));
  }
  for(const inputs of [0,9,'1',1.5])assert.throws(()=>parseSamples('1',inputs));
  for(const samples of [[],[4],[-1],[1.5],['1'],Array(3),Array(10001).fill(0)]){
    assert.throws(()=>reviewChip(xor,undefined,samples));
  }
  assert.throws(()=>reviewChip({design:{inputs:2,gates:[[2,5]]}}));
  assert.throws(()=>parseSamples('1,0\n'.repeat(10001),2));
});

test('Parallel Reality: largest builder width and depth, bounded 10,000-row history',()=>{
  const design={inputs:8,gates:Array.from({length:64},(_,i)=>[i?9+i:2,1])};
  const samples=parseSamples('1,0,0,0,0,0,0,0\n'.repeat(10000),8);
  const r=reviewChip({design},{type:'gate',index:63,value:0},samples);
  assert.equal(r.totalCases,256);
  assert.equal(r.depth,64);
  assert.equal(r.total,10000);
  assert.equal(r.falls,10000);
  assert.equal(r.rows[0].signalsA.length,74);
  assert.equal(r.rows[0],r.rows.at(-1));
  assert.deepEqual(r.sensitivity,[256,0,0,0,0,0,0,0]);
});

test('Custom inputs accept spreadsheets, compact bits and explicit counts in pin order',()=>{
  assert.deepEqual(parseSamples('A\tB\tCount\r\n1\t0\t2\r\n0\t1\t1',2),[1,1,2]);
  assert.deepEqual(parseSamples('10\n01\n11',2),[1,2,3]);
  assert.deepEqual(parseSamples('A,B,Count\n1,1,10000',2),Array(10000).fill(3));
  for(const data of ['1,0,3','1\t0\t','1,0,2\nA,B,Count','A,B,Count\n1,0,-1','A,B,Count\n1,0,1.5','A,B,Count\n0,0,0','A,B,Count\n1,0,10000\n0,0,1']){
    assert.throws(()=>parseSamples(data,2));
  }
  assert.throws(()=>parseSamples('A,B\n\n1,2',2),e=>e.line===3);
});

test('Batch input patterns preserve counts and round trip through editable CSV',()=>{
  assert.deepEqual(generateSamples(2,'cycle',6),[0,1,2,3,0,1]);
  assert.deepEqual(generateSamples(3,'single',4),[1,2,4,1]);
  assert.deepEqual(generateSamples(8,'extremes',4),[0,255,0,255]);
  for(let width=1;width<=8;width++){
    const rows=[0,0,1,1,1,...generateSamples(width,'random',100),0,0];
    assert.deepEqual(parseSamples(sampleCSV(rows,width),width),rows);
  }
  for(const count of [0,-1,1.5,10001,Infinity])assert.throws(()=>generateSamples(2,'cycle',count));
  assert.throws(()=>generateSamples(2,'invalid',5));
  assert.throws(()=>sampleCSV([4],2));
});

test('C through H are live pins on review copies without changing the source',()=>{
  const saved=structuredClone(xor);
  for(let inputs=3;inputs<=8;inputs++){
    const copy=extendInputs(xor,inputs);
    const result=reviewChip(copy,{type:'pin',index:inputs-1,value:1});
    assert.equal(result.total,2**inputs);
    assert.equal(result.matches,result.total);
    assert.equal(result.changed,result.total/2);
    assert.deepEqual(result.sensitivity,Array(inputs).fill(result.total));
    assert.equal(copy.design.gates.length,4*(inputs-1));
  }
  assert.deepEqual(xor,saved);
});

test('Extended NAND circuits retain target rules and original wiring errors',()=>{
  for(const app of examples()){
    if(!['AND','OR','NAND','NOR','XOR','XNOR'].includes(app.target))continue;
    for(let width=app.design.inputs+1;width<=8;width++){
      const copy=extendInputs(app,width);
      assert.equal(copy.target,app.target);
      assert.equal(assess(copy.design,copy.target).matched,2**width);
    }
  }
  const broken=extendInputs({design:nand,target:'XOR'},3);
  assert.equal(reviewChip(broken).matches,6);
  const custom=extendInputs({design:nand},3);
  assert.equal(custom.target,null);
  assert.equal(reviewChip(custom,{type:'flip',index:2}).changed,8);
  for(const width of [0,1,3.5,9,'3'])assert.throws(()=>extendInputs(xor,width));
  const full={inputs:2,gates:Array.from({length:64},()=>[2,3])};
  assert.throws(()=>extendInputs({design:full},3),/capacity/);
});

test('simultaneous holds match an independent per-pin replay across the 8-input truth table',()=>{
  const detail=extendInputs(xor,8);
  const values=[0,null,1,null,null,1,null,0];
  const report=reviewChip(detail,{type:'multi',values});
  assert.equal(report.distinctTestInputs,16);
  assert.equal(report.total,256);
  for(const {k,altK,b} of report.rows){
    const bits=values.map((v,i)=>v??((k>>i)&1));
    assert.equal(altK,bits.reduce((sum,v,i)=>sum+v*2**i,0));
    assert.equal(b,bits.reduce((a,v)=>a^v,0));
  }
  values.forEach((v,i)=>{
    if(v===null)return assert.equal(report.releaseChanges[i],null);
    const other=reviewChip(detail,{type:'multi',values:values.map((x,j)=>i===j?null:x)});
    assert.equal(report.releaseChanges[i],report.rows.filter((r,k)=>r.b!==other.rows[k].b).length);
  });
});

test('multi replay weights duplicate rows, accepts all free and rejects ambiguous settings',()=>{
  const simulate=values=>reviewChip(xor,{type:'multi',values},[0,0,1,2,3]);
  const held=simulate([1,0]);
  assert.equal(held.changed,3);
  assert.equal(held.afterOn,5);
  assert.deepEqual(held.releaseChanges,[3,2]);
  assert.equal(held.distinctTestInputs,1);
  const free=simulate([null,null]);
  assert.equal(free.changed,0);
  assert.equal(free.distinctTestInputs,4);
  assert.deepEqual(free.releaseChanges,[null,null]);
  for(const values of [null,{},[0],[0,0,0],['0',1],[undefined,1],[1,2],[,1],[true,0]])
    assert.throws(()=>simulate(values),/width|value/);
});
