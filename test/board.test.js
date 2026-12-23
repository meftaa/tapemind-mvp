import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boardModel,projectBoard} from '../src/web/board.js';
import {assess} from '../src/web/builder.js';

function model(d,bits){
  const values=[0,1,...bits],depths=values.map(()=>0);
  for(const [a,b] of d.gates){
    depths.push(Math.max(depths[a],depths[b])+1);
    values.push(1-(values[a]&values[b]));
  }
  return boardModel(d,values,values.map((_,i)=>String(i)),depths);
}
test('3D model carries the same output as the builder across all XOR cases',()=>{
  const d={inputs:2,gates:[[2,3],[2,4],[3,4],[5,6]]};
  for(let k=0;k<4;k++){
    const board=model(d,[k&1,k>>1]);
    assert.equal(board.nodes.at(-1).value,Number(assess(d,'XOR').outputs[k]));
    assert.equal(board.wires.length,9);
    for(const w of board.wires){
      const source=board.nodes.find(n=>n.id===w.src);
      assert.equal(w.value,source.value);
      assert.deepEqual(w.points[0],[source.x,source.y]);
      if(w.to!==8)assert.equal(d.gates[w.to-4][w.pin],w.src);
    }
  }
});
test('Both tied input legs, constant pins, and disconnected gates remain distinct',()=>{
  const b=model({inputs:1,gates:[[1,0],[3,3],[2,2]]},[1]);
  assert.deepEqual(b.nodes.map(x=>x.id),[0,1,2,3,4,5,6]);
  assert.equal(b.wires.at(-1).src,5);
  assert.notDeepEqual(b.wires[2].points,b.wires[3].points);
  assert.equal(b.nodes.at(-1).value,0);
});
test('Reset projection fits narrow and desktop viewports for a 64-gate chain',()=>{
  const m=model({inputs:1,gates:Array.from({length:64},(_,i)=>[2+i,2+i])},[0]);
  for(const w of [255,960])for(const yaw of [-.17,0,1.4,3.5]){
    const {project}=projectBoard(m,w,310,{yaw,tilt:.61,panX:0,panY:0,zoom:1});
    for(const n of m.nodes){
      const [x,y]=project(n.x,n.y,21);
      assert.ok(x>0&&x<w&&y>0&&y<310);
    }
  }
});
