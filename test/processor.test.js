import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {drag,home,matrix,halfHeight,rotate} from '../src/web/chip/rotation.js';
import {unpackMesh} from '../src/web/chip/renderer.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('a centre swipe turns the chip over, a second swipe completes 360 degrees',()=>{
  for(const [dx,dy] of [[240,0],[0,-240],[144,192]]){
    const back=drag(home,dx,dy,0,0,240);
    near(matrix(back)[5],-matrix(home)[5]);
    const full=drag(back,dx,dy,0,0,240);
    matrix(full).forEach((x,i)=>near(x,matrix(home)[i]));
  }
});
test('a stroke near the rim adds roll and arbitrary rotations preserve length',()=>{
  let q=drag([0,0,0,1],20,0,0,-100,240);
  assert.ok(Math.abs(q[2])>.05);
  for(let i=1;i<3000;i++)q=drag(q,Math.sin(i),Math.cos(i),50,-25,240);
  near(Math.hypot(...q),1);
  for(const k of [0,3,6])near(Math.hypot(...matrix(q).slice(k,k+3)),1);
});
test('packed blender geometry is publishable and fits the viewport while tumbling',()=>{
  assert.match(readFileSync('scripts/publish.mjs','utf8'),/'processor\.bin'/);
  const bytes=gunzipSync(readFileSync('src/web/chip/processor.bin'));
  const {vertices,indices}=unpackMesh(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  assert.ok(indices.length>1000);
  const v=new Int16Array(vertices.buffer);
  for(let turn=0;turn<24;turn++){
    const m=matrix(rotate(home,turn*.31,turn*.15,-turn*.23)),h=halfHeight(m);
    for(let i=0;i<v.length;i+=8){
      for(const lift of [0,1]){
        const x=v[i]/4096,y=(v[i+1]+v[i+3]*lift)/4096,z=v[i+2]/4096;
        assert.ok(Math.abs(m[0]*x+m[3]*y+m[6]*z)<h*1.5);
        assert.ok(Math.abs(m[1]*x+m[4]*y+m[7]*z)<h*.98);
      }
    }
  }
});
