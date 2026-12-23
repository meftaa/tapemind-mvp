import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedRoute} from '../src/web/suggest.js';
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
