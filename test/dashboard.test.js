import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assess} from '../src/web/builder.js';
import {describeCircuit,readApp} from '../src/web/apps.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('both dashboard surfaces load the shared theme last',()=>{
  for(const name of ['studio','index']){
    const html=read('src/web/'+name+'.html');
    assert.ok(html.indexOf('dashboard.css')>html.indexOf('shell.css'));
  }
  const css=read('src/web/dashboard.css');
  assert.match(css,/\.tm-playback\{top:[^}]+bottom:auto/);
  assert.match(css,/#builder #b-score\{color:var\(--ink\);background:var\(--tint\)/);
});
test('self-hosted motion assets are published and allowed by the page policy',()=>{
  assert.match(read('netlify.toml'),/media-src 'self';/);
  for(const name of ['forge.webm','forge.webp']){
    assert.ok(read('scripts/publish.mjs').includes(name));
    assert.ok(readFileSync(new URL('../src/web/'+name,import.meta.url)).length>1000);
  }
});
test('the dashboard ships the processor styles and all four local render layers',()=>{
  const publish=read('scripts/publish.mjs');
  assert.ok(read('src/web/dashboard.js').includes('./chip/tapemind-chip.js'));
  for(const name of ['tapemind-chip.css','board.webp','core.webp','lid.webp','traces.webp']){
    assert.ok(publish.includes("'"+name+"'"),name);
    const data=readFileSync(new URL('../src/web/chip/'+name,import.meta.url));
    if(name.endsWith('.webp'))assert.equal(data.toString('ascii',8,12),'WEBP');
    else assert.match(data.toString(),/prefers-reduced-motion/);
  }
});
test('dashboard examples have exact simulated waveforms',()=>{
  for(const [name,expected] of [['XOR','0110'],['Majority','00010111'],['4-input AND','0000000000000001']]){
    const app=readApp(describeCircuit(name)),report=assess(app.design,app.target);
    assert.equal(report.outputs,expected);
    assert.equal(report.matched,report.total);
  }
});
