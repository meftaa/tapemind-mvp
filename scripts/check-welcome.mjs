import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=file=>readFileSync(new URL('../src/web/'+file,import.meta.url),'utf8');
for (const page of ['index','studio']) test(page+' initial state',()=>{
  const html=read(page+'.html');
  assert.match(html,/<html lang="en" data-boot>/);
  assert.ok(html.includes('welcome.css')&&html.includes('welcome.js'));
  if(page==='studio')assert.match(html,/<section id="studio" hidden>/);
  assert.match(read(page==='index'?'app.js':'studio.js'),/tm-page-ready/);
  assert.match(read('shell.js'),/tm-shell-ready/);
});
for(const hash of ['','#studio','#builder','#invalid','#wallet'])test('startup '+(hash||'home'),()=>{
  const src=read('studio.js'), nodes={tabs:{children:[]}};
  runInNewContext(src.slice(src.indexOf('const pages='),src.indexOf("window.addEventListener('hashchange'"))+'route()',{
    location:{hash},window:{scrollTo(){}},$:id=>nodes[id]??={}
  });
  assert.deepEqual(Object.keys(nodes).filter(k=>nodes[k].hidden===false),[hash==='#invalid'||!hash?'home':hash.slice(1)]);
});
for(const lang of ['en','bn','zh'])test('loading and recovery '+lang,()=>{
 const window=new EventTarget(), elements={button:{hidden:true}},timers=new Map();
 let removed=false,ready=false,reload=false;
 const screen={querySelector:k=>elements[k]??={},remove(){removed=true}};
 runInNewContext(read('welcome.js'),{window,document:{documentElement:{removeAttribute:k=>ready=k==='data-boot'},getElementById:()=>screen},
 location:{search:'?lang='+lang,reload:()=>reload=true},URLSearchParams,performance:{now:()=>0},matchMedia:()=>({matches:lang==='zh'}),
 setTimeout(fn,n){timers.set(n,fn);return n},clearTimeout:n=>timers.delete(n)});
 assert.equal(elements.strong.textContent,['Welcome to TapeMind','TapeMind-এ স্বাগতম','欢迎来到 TapeMind'][['en','bn','zh'].indexOf(lang)]);
 const order=['tm-shell-ready','tm-page-ready'];
 if(lang==='bn')order.reverse();
 window.dispatchEvent(new Event(order[0]));
 assert.ok(!ready&&!removed);
 if(lang==='bn'){timers.get(10000)();assert.equal(elements.button.hidden,false);elements.button.onclick();assert.ok(reload)}
 window.dispatchEvent(new Event(order[1]));
 assert.ok(!timers.has(10000));
 timers.get(lang==='zh'?0:650)();
 assert.ok(ready&&removed);
});
