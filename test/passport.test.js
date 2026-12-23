import {test} from 'node:test';
import assert from 'node:assert/strict';
import {batch, createPassport, replayPassport, diagnose, reference, readFragment, shareFragment} from '../sdk/index.mjs';

const nand={inputs:2,gates:[[2,3]]};
test('passport: genuine evidence can still contain a failed design', async()=>{
  const p=await createPassport(nand,'AND');
  assert.equal(p.matched,0);
  assert.deepEqual(await replayPassport(JSON.parse(JSON.stringify(p))),p);
  for(const delta of [{outputs:'0000'},{digest:''},{target:'NAND'},{extra:true},{stage:'changed'}])
    await assert.rejects(replayPassport({...p,...delta}));
  const q=await createPassport(nand,'NAND');
  assert.equal(q.dna,p.dna);assert.notEqual(q.digest,p.digest);
});
test('passport: synthesis and links reproduce every builder rule and width', async()=>{
  for(const target of ['XOR','OR','XNOR','NOR','AND','NAND','NOT','MAJ','CAP']){
    for(const inputs of ({NOT:[1],MAJ:[3],CAP:[8]})[target]??[1,2,3,4,5,6,7,8]){
      const design=reference(inputs,target);
      const passport=await createPassport(design,target);
      assert.equal(passport.matched,2**inputs);
      assert.deepEqual(readFragment(shareFragment(passport)),{design,target});
    }
  }
});
test('doctor distinguishes repair and equivalent optimization',()=>{
  const repair=diagnose(nand,'AND');
  assert.equal(repair.original.mismatches[0],0);
  assert.equal(repair.candidate.outputs,'0001');
  const opt=diagnose({inputs:2,gates:[[2,3],[3,2],[1,1],[4,5]]},'AND');
  assert.equal(opt.original.outputs,opt.candidate.outputs);
  assert.equal(opt.candidate.nandCount,2);
  assert.equal(diagnose(nand,'NAND').candidate,null);
});
test('batch rejects illegal inputs and separates invalid from mismatch',async()=>{
  const rows=await batch([{design:nand,target:'NAND'},{design:nand,target:'AND'},null,
    {design:{inputs:2,gates:[[2,4]]},target:'AND'},{design:nand,target:'CAP'}]);
  assert.deepEqual(rows.map(r=>r.status),['MATCH','MISMATCH','ERROR','ERROR','ERROR']);
  await assert.rejects(batch(Array(101)));
  assert.throws(()=>readFragment('#passport?data=%'));
  assert.throws(()=>readFragment('#passport?data='+JSON.stringify([nand,'CAP'])));
  assert.throws(()=>readFragment('#passport?data='+'x'.repeat(4096)));
});
