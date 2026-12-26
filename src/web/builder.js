import {mountBoard,pinchZoom} from './board.js';
// Acyclic NAND circuits. Numbering follows TAP-02: 0/1, input pins, gates.
import {compileConstruction,encodeNandRecords} from '../candidate/compiler.js';
import {bytesToHex,sha256Hex} from '../core/hex.js';
const stage='LOCAL ONLY — NOT TAPED OUT';
const xor={inputs:2,gates:[[2,3],[2,4],[3,4],[5,6]]};
const range=n=>Array.from({length:n},(_,i)=>i);
export function validateDesign({inputs,gates}){
  if(!Number.isInteger(inputs)||inputs<1||inputs>8||!Array.isArray(gates)||!gates.length||gates.length>64)throw Error();
  return {inputs,gates:Array.from(gates,(pair,i)=>{
    if(!Array.isArray(pair)||pair.length!==2||![pair[0],pair[1]].every(v=>Number.isInteger(v)&&v>=0&&v<inputs+2+i))throw Error();
    return [pair[0],pair[1]];
  })};
}
function signals(d,k){
  const s=[0,1,...range(d.inputs).map(i=>(k>>i)&1)];
  for(const [a,b] of d.gates)s.push(1-(s[a]&s[b]));
  return s;
}
function depths(d){
  const levels=Array(d.inputs+2).fill(0);
  for(const [a,b] of d.gates)levels.push(Math.max(levels[a],levels[b])+1);
  return levels;
}
export function assess(input,target){
  const d=validateDesign(input),n=2**d.inputs;
  const outputs=range(n).map(i=>signals(d,i).at(-1)).join('');
  const expected=range(n).map(i=>{
    if(target==='XOR')return i.toString(2).split('1').length%2===0?1:0;
    if(target==='NOR')return +(i===0);
    if(target==='XNOR')return +(i.toString(2).split('1').length%2===1);
    if(target==='NOT'&&d.inputs===1)return +(i===0);
    if(target==='MAJ'&&d.inputs===3)return +([3,5,6,7].includes(i));
    if(target==='AND')return +(i===n-1);
    if(target==='OR')return +(i>0);
    if(target==='NAND')return +(i!==n-1);
    if(target==='CAP'&&d.inputs===8)return +((i&15)<=(i>>4));
    throw Error();
  }).join('');
  const mismatches=range(n).filter(i=>outputs[i]!==expected[i]);
  const base=d.inputs+2;
  const used=new Set([base+d.gates.length-1]);
  for(let j=d.gates.length-1;j>=0;j--)if(used.has(j+base))d.gates[j].forEach(k=>used.add(k));
  return {stage,design:d,target,inputOrder:'bit 0 = A, rows in ascending integer order',
    expected,outputs,matched:n-mismatches.length,total:n,mismatches,
    nandCount:d.gates.length,outputDepth:depths(d).at(-1),
    unusedGates:range(d.gates.length).filter(j=>!used.has(j+base)).map(j=>j+base),
    externalUsage:null,adoption:null,financialImpact:null};
}
function initial(d,target='XOR'){
  const levels=depths(d),count={};
  const rows=Math.max(...levels.slice(d.inputs+2).map(n=>levels.filter(v=>v===n).length),2);
  const middle=Math.max(180,rows*72,d.inputs*31);

  const pos=d.gates.map((_,i)=>{
    const depth=levels[d.inputs+2+i];
    count[depth]=(count[depth]||0)+1;
    const size=levels.filter(v=>v===depth).length;
    return [172+(depth-1)*224,middle-36+(count[depth]-(size+1)/2)*148];
  });
  return {d,target,pos};
}
// The default example is generated on every first visit, even without user edits.
export function initialDraft(){
  const {d,target,pos}=initial(structuredClone(xor));
  return {design:d,target,sample:1,stage,pos};
}
export function mount(root,zh=false){
  const bn=document.documentElement.dataset.locale==='bn';
  const t=(en,cn,bengali)=>zh?cn:bn&&bengali?bengali:en;
  const glyph=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const tool=(id,label,path)=>`<button id="b-${id}" title="${label}" aria-label="${label}">${glyph(path)}</button>`;
  const expandPath='M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6';
  const shrinkPath='M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3';
  const expand=t('Fullscreen','全屏','পূর্ণ পর্দা');
  const exit=t('Exit fullscreen','退出全屏','পূর্ণ পর্দা থেকে বের হন');
  root.classList.add('builder');
  root.innerHTML=`
    <div class="b-title"><small>TAPEMIND / NAND · ${stage}</small><h1>${t('Circuit builder','电路编辑器','সার্কিট নির্মাতা')}</h1></div>
    <article class="b-editor">
    <dialog id="b-dialog" aria-label="${t('Circuit builder','电路编辑器','সার্কিট নির্মাতা')}"></dialog>
    <div class="b-workspace">
    <div class="b-top">
    <span id="b-draft" role="status"></span>
    <select id="b-template" aria-label="${t('Load circuit','载入电路','সার্কিট খুলুন')}">
    <option value="">${t('Load circuit…','载入电路…','সার্কিট খুলুন…')}</option>
    <option value="1">${t('Start with one gate','从一个门开始','একটি গেট দিয়ে শুরু করুন')}</option><option value="2">XOR</option><option value="3">${t('4-bit spending cap','4 位消费上限','৪-বিট খরচের সীমা')}</option></select>
    <button id="b-review">${glyph('M3 6h4c5 0 5 12 10 12h4m-3-3 3 3-3 3M3 18h4c5 0 5-12 10-12h4m-3-3 3 3-3 3')}<span>${t('Review chip','芯片推演','চিপ যাচাই')}</span></button>
    <button id="b-full" title="${expand}" aria-label="${expand}">${glyph(expandPath)}<span>${expand}</span></button>
    </div>
    <div class="b-display">
    <div class="b-stage">
    <div class="b-bar">
      <div class="b-palette" role="group" aria-label="${t('Edit circuit','编辑电路','সার্কিট সম্পাদনা')}">
        <button id="b-add" title="${t('Add NAND gate','添加与非门','NAND গেট যোগ করুন')}">+ NAND</button>
        ${tool('undo',t('Undo','撤销','পূর্বাবস্থায় ফিরুন'),'M9 5l-6 6 6 6M3 11h11q7 0 7 8')}
        ${tool('redo',t('Redo','重做','আবার করুন'),'M15 5l6 6-6 6M21 11H10q-7 0-7 8')}
        ${tool('arrange',t('Auto layout','自动布局','স্বয়ংক্রিয়ভাবে সাজান'),'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h3V6h3m-3 6v6h3')}
        ${tool('del',t('Delete gate','删除门','গেট মুছুন'),'M3 6h18M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7')}
      </div>
    <div class="b-view">
      <button id="b-flat">2D</button><button id="b-spatial">3D</button>
      <div id="b-scale">
        <button id="b-minus" aria-label="${t('Zoom out','缩小','ছোট করুন')}">−</button>
        <button id="b-reset" title="${t('Reset view','重置视图','দৃশ্য পুনঃস্থাপন')}">100%</button>
        <button id="b-plus" aria-label="${t('Zoom in','放大','বড় করুন')}">+</button>
      </div>
      <div id="b-camera">
        <button id="b-left" aria-label="${t('Rotate left','向左旋转','বামে ঘোরান')}">↶</button>
        <button id="b-right" aria-label="${t('Rotate right','向右旋转','ডানে ঘোরান')}">↷</button>
        <button id="b-zoomout" aria-label="${t('Zoom out','缩小','ছোট করুন')}">−</button>
        <button id="b-in" aria-label="${t('Zoom in','放大','বড় করুন')}">+</button>
        <button id="b-pan" aria-pressed="false" title="${t('Pan','平移','সরান')}" aria-label="${t('Pan','平移','সরান')}">${glyph('M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3')}<span>${t('Pan','平移','সরান')}</span></button>
        <button id="b-fit" title="${t('Reset view','重置视图','দৃশ্য পুনঃস্থাপন')}" aria-label="${t('Reset view','重置视图','দৃশ্য পুনঃস্থাপন')}">${glyph('M5 5a10 10 0 1 1-2 10M5 1v6h6')}<span>${t('Reset view','重置视图','দৃশ্য পুনঃস্থাপন')}</span></button>
      </div>
    </div>
    </div>
    <canvas id="b-board" role="img" tabindex="0" aria-describedby="b-reading" aria-label="${t('3D NAND circuit. Arrows rotate, plus and minus zoom, Home resets.','三维与非门电路。方向键旋转，加减键缩放，Home 重置。','ত্রিমাত্রিক NAND সার্কিট। তীর দিয়ে ঘোরান, প্লাস ও মাইনাস দিয়ে ছোট-বড় করুন, হোম দিয়ে পুনঃস্থাপন করুন।')}"></canvas>
    <div class="b-plane" tabindex="0"><svg xmlns="http://www.w3.org/2000/svg" aria-label="NAND" id="b-graph"></svg></div>
    <div class="b-compose">
      <form id="b-generate">
        ${glyph('M10 3Q10 11 2 12Q10 13 10 21Q11 13 19 12Q11 11 10 3ZM19 2V8M16 5H22')}
        <input id="b-rule" required maxlength="160" autocomplete="off" aria-label="${t('Describe a circuit','描述电路','সার্কিটের বর্ণনা দিন')}" placeholder="${t('Try 4-input AND or XOR','描述电路，例如 4 输入与门','লিখুন 4-input AND')}">
        <button type="submit">${glyph('M6 3L20 12 6 21Z')}${t('Generate','生成','তৈরি করুন')}</button>
      </form>
      <p id="b-info" role="status"></p>
      <p id="b-guidance"></p>
    </div>
    </div>
    <div class="b-panel">
      <h3>${t('Circuit','电路','সার্কিট')}</h3>
      <div id="b-name"></div>
      <details class="b-table" open>
        <summary>${t('Truth table','真值表','সত্যক সারণি')}</summary>
        <div id="b-preview"></div>
      </details>
      <div class="b-inputs">
        <label>${t('Inputs','输入','ইনপুট')} <select id="b-size"></select></label>
        <div id="b-bits"></div>
      </div>
      <div class="b-output">${t('Output','输出','আউটপুট')} <strong id="b-out" aria-live="polite"></strong></div>
    </div>
    </div></div>
    <div class="b-tools">
      <button id="b-play">${t('Play gates','播放','গেট চালান')}</button>
      <button id="b-step">${t('Next gate','下一门','পরের গেট')}</button>
      <div id="b-reading" role="status"></div>
    </div>
    <div class="b-tools"><label>${t('Gate','门','গেট')} <select id="b-selected"></select></label>
    <label>IN 1 <select id="b-in0"></select></label><label>IN 2 <select id="b-in1"></select></label>
    </div>
    <div class="b-tools"><button id="b-download">${t('Export JSON','导出 JSON','JSON রপ্তানি')}</button>
    <button id="b-import">${t('Import JSON','导入 JSON','JSON আমদানি')}</button><input type="file" id="b-file" accept=".json" hidden></div></article>
    <article><small>${stage}</small>
    <h2>${t('Proof of Useful Circuit','电路实用性证据','সার্কিটের কার্যকারিতার প্রমাণ')}</h2>
    <label>${t('Compare against','验证目标','যে নিয়মের সাথে মিলাবেন')} <select id="b-target"></select></label>
    <p id="b-score" role="status"></p>
    <p>${t('All inputs checked locally. XOR means odd parity. The 4-bit cap compares A–D with E–H, low bit first. External use, adoption and savings are unknown.','穷举本地输入。XOR 表示奇校验。4 位上限比较 A–D 和 E–H，低位在前。外部使用量、采用率和节省金额未知。','সব ইনপুট স্থানীয়ভাবে যাচাই করা হয়। XOR বিজোড় প্যারিটি দেখায়। ৪-বিট সীমায় A–D ও E–H এর তুলনা হয়। সর্বনিম্ন বিট আগে। বাইরের ব্যবহার ও সাশ্রয় অজানা।')}</p>
    <button id="b-check-use">${t('Check public mission matches','查看公共任务匹配','প্রকাশ্য মিশনের সাথে মিল দেখুন')}</button>
    <p id="b-use" role="status"></p>
    <button id="b-evidence"  class="primary">${t('Export evidence','导出证据','প্রমাণ রপ্তানি')}</button>
    <details><summary>${t('Truth table · choose an input','真值表 · 选择输入','সত্যক সারণি · ইনপুট বাছুন')}</summary><div id="b-rows"></div></details></article>`;
  const el=id=>root.querySelector('#b-'+id);
  const letter=i=>String.fromCharCode(65+i);
  const graph=el('graph'),plane=graph.parentElement;
  let state=initial(xor),k=1,selected=0,past=[],future=[],drag=null,pending=null;
  const dialog=el('dialog'),workspace=root.querySelector('.b-workspace');
  function fullscreen(active){
    const label=active?exit:expand;
    const toggle=el('full');
    toggle.title=label;
    toggle.querySelector('path').setAttribute('d',active?shrinkPath:expandPath);
    toggle.setAttribute('aria-label',label);
    toggle.querySelector('span').textContent=label;
    if(active){
      dialog.append(workspace);
      dialog.showModal();
    }else{
      dialog.close();
      dialog.after(workspace);
    }
    toggle.focus({preventScroll:true});
  }
  el('review').onclick=()=>{
    if(dialog.open)fullscreen(false);
    window.dispatchEvent(new CustomEvent('tm-review'));
  };
  el('full').onclick=()=>fullscreen(!dialog.open);
  dialog.oncancel=e=>{e.preventDefault();fullscreen(false)};
  window.addEventListener('hashchange',()=>{if(dialog.open)fullscreen(false)});
  el('generate').onsubmit=async e=>{
    e.preventDefault();
    const field=el('rule'),button=e.currentTarget.querySelector('button');
    const prompt=field.value;
    button.disabled=true;
    try{
      const {describeCircuit,readApp}=await import('./apps.js');
      const route=describeCircuit(prompt,t);
      if(!route)throw Error();
      const app=readApp(route,t);
      if(assess(app.design,app.target).mismatches.length)throw Error();
      load(app.design,app.target,app.sample);
      field.value='';
      tell(t('Generated locally · Undo to restore the last circuit.','已在本地生成，撤销可恢复上个电路。','স্থানীয়ভাবে তৈরি হয়েছে। আগের সার্কিট পেতে পূর্বাবস্থায় ফিরুন।'));
    }catch{
      tell(t('Try XOR, 4-input AND, majority or limit 10.','请输入异或门、4 输入与门、多数表决或上限 10。','লিখুন XOR, 4-input AND, majority অথবা limit 10।'));
      field.focus();
    }finally{button.disabled=false}
  };
  let timer=null;
  function stop(){
    clearInterval(timer);
    timer=null;
    el('play').textContent=t('Play gates','播放','গেট চালান');
  }
  function setSelection(j){
    selected=j;
    opts('selected',state.d.gates.map((_,i)=>[i,'G'+(i+1)]),j);
    for(const m of [0,1])opts('in'+m,pins().slice(0,state.d.inputs+2+j).map((name,i)=>[i,name]),state.d.gates[j][m]);
    links();
    board(state.d,signals(state.d,k),pins(),depths(state.d),j,state.pos);
  }
  function inspect(j){
    setSelection(j);
    if(!plane.hidden)focusGate();
  }
  const board=mountBoard(root,{
    stop,select:j=>{stop();inspect(j)},move,position,toggle,rewire,cancel:cancelFlat
  },t);
  el('play').onclick=()=>{
    if(timer!==null){stop();return}
    inspect(selected===state.d.gates.length-1?0:selected);
    el('play').textContent=t('Pause','暂停','বিরতি');
    timer=setInterval(()=>{
      if(root.hidden||document.hidden||selected>=state.d.gates.length-1){stop();return}
      inspect(selected+1);
      if(selected===state.d.gates.length-1)stop();
    },1150);
  };
  el('step').onclick=()=>{stop();inspect((selected+1)%state.d.gates.length)};
  window.addEventListener('hashchange',stop);
  document.addEventListener('visibilitychange',stop);
  function tell(s){el('info').textContent=s}
  function commit(next){
    past.push(state); if(past.length>60)past.shift();
    future=[];state=next;draw();
  }
  function targets(d){
    return ['XOR','AND','OR','NAND','NOR','XNOR',...(d.inputs===8?['CAP']:d.inputs===1?['NOT']:d.inputs===3?['MAJ']:[])];
  }
  function load(d,target,sample=0,pos,restore=false){
    const next=initial(validateDesign(d),target);
    if(Array.isArray(pos)&&pos.length===d.gates.length&&
      Array.from(pos).every(p=>Array.isArray(p)&&p.length===2&&
        Number.isFinite(p[0])&&p[0]>=124&&p[0]<=50000&&Number.isFinite(p[1])&&p[1]>=12&&p[1]<=50000)){
      next.pos=structuredClone(pos);
    }
    selected=0;
    k=Number.isInteger(sample)&&sample>=0&&sample<2**d.inputs?sample:0;
    zoom=1;el('reset').textContent='100%';
    if(restore){past=[];future=[];state=next;draw()}
    else commit(next);
    plane.scrollTo(0,0);
  }
  function pins(){
    const {d}=state;
    return range(d.inputs+2).map(i=>i<2?String(i):letter(i-2)).concat(d.gates.map((_,j)=>'G'+(j+1)));
  }
  let zoom=1;
  function scale(value,center=true){
    zoom=Math.round(Math.max(.6,Math.min(5,value))*10)/10;
    el('reset').textContent=Math.round(zoom*100)+'%';
    links();
    if(!center)return;
    if(zoom===1)plane.scrollTo(0,0);
    else focusGate();
  }
  el('minus').onclick=()=>scale(zoom-.2);
  el('plus').onclick=()=>scale(zoom+.2);
  el('reset').onclick=()=>scale(1);

  function links(){
    const {d,pos}=state;
    const s=signals(d,k),names=pins(),base=d.inputs+2;
    const visible=range(base).filter(i=>i>=2||d.gates.some(pair=>pair.includes(i)));
    const middle=Math.max(180,d.inputs*31);
    const positions=range(base).map(i=>[32,middle-20+(visible.indexOf(i)-(visible.length-1)/2)*Math.min(216,2*(middle-26)/Math.max(1,visible.length-1))]).concat(pos);
    function path(i,x,y){
      const [a,b]=positions[i],left=a+(i<base?62:108),top=b+(i<base?20:36);
      const bend=left+(x-left)*(i<base ? .25 : .5);
      const r=Math.min(8,Math.abs(y-top)/2,Math.abs(x-left)/5);
      const dx=Math.sign(x-left)*r,dy=Math.sign(y-top)*r;
      return `M${left} ${top} H${bend-dx} Q${bend} ${top} ${bend} ${top+dy} V${y-dy} Q${bend} ${y} ${bend+dx} ${y} H${x}`;
    }
    function wire(route,active){
      const base=`<path d="${route}" class="b-${active}"/>`;
      return active?base+`<path d="${route}" class="pulse"/>`:base;
    }
    let svg=`<defs>
      <linearGradient id="nand-face" x2=".25" y2="1">
        <stop stop-color="#565962"/><stop offset=".44" stop-color="#32363c"/><stop offset="1" stop-color="#181f23"/>
      </linearGradient>
      <linearGradient id="nand-edge" x2="0" y2="1">
        <stop stop-color="#bfc5c6"/><stop offset=".42" stop-color="#646c70"/><stop offset="1" stop-color="#303b3f"/>
      </linearGradient>
      <radialGradient id="nand-led" cx=".35" cy=".26" r=".8">
        <stop stop-color="white"/><stop offset=".5" stop-color="#4affb3"/><stop offset="1" stop-color="#00c881"/>
      </radialGradient>
    </defs>`;
    d.gates.forEach((pair,j)=>{
      const [x,y]=pos[j];
      pair.forEach((i,m)=>{svg+=wire(path(i,x,y+18+m*36),s[i])});
    });
    const [endX,endY]=pos.at(-1),out=s.at(-1);
    svg+=`<g transform="translate(${endX+108} ${endY+36})">
      ${wire('M0 0 H52',out)}<circle cx="52" r="10" class="led b-${out}"/>
      <rect x="70" y="-15" width="56" height="30" rx="7"/><text x="98" y="5">OUT</text></g>`;
    // Keep the painted contacts small and enlarge their pointer targets.
    const pin=(x,y,data,style)=>`<g transform="translate(${x} ${y})">
      <circle r="7" class="${style}"/><circle r="17" class="b-contact" ${data}/></g>`;
    positions.forEach(([x,y],i)=>{
      const gate=i>=base,j=i-base;
      if(!gate&&!visible.includes(i))return;
      svg+=`<g transform="translate(${x},${y})">`;
      if(gate){
        svg+=`<path d="M5 0 H68 A36 36 0 0 1 68 72 H5 Q11 36 5 0Z" class="chip ${selected===j?'chosen':''}" data-gate="${j}"/>
          <text x="52" y="34">NAND</text>
          <text x="52" y="53" class="signal b-level-${s[i]}">G${j+1} · ${s[i]}</text>
          <title>G${j+1} · NAND = ${s[i]}</title>`;
        for(let m=0;m<2;m++)svg+=pin(0,18+m*36,`data-dst="${j}" data-pin="${m}"`,pending!=null&&pending<i?'socket ready':'socket');
      }else svg+=`<rect x="-15" y="1" width="60" height="38" rx="10" ${i>=2?'data-bit="'+(i-2)+'"':''} class="level-${s[i]}"/>
        <text x="15" y="25">${i<2?names[i]:names[i]+'  '+s[i]}</text>`;
      svg+=pin(gate?108:62,gate?36:20,`data-src="${i}"`,pending===i?'socket ready':gate?'socket':'jack b-'+s[i])+'</g>';
    });
    if(drag?.src!==undefined&&drag.moved)svg+=`<path class="b-wire" d="${path(drag.src,drag.x,drag.y)}"/>`;
    const width=Math.max(endX+268,...pos.map(([x])=>x+145));
    const height=Math.max(middle*2,...pos.map(([,y])=>y+108));
    // Keep the pointer transform stable until the drag finishes.
    if(!drag){
      graph.setAttribute('viewBox',`0 0 ${width} ${height}`);
      const compact=width<=900&&height<=420;
      graph.style.width=compact?`${100*zoom}%`:`max(${100*zoom}%, ${width*.7*zoom}px)`;
      graph.style.height=compact?`${100*zoom}%`:`max(${100*zoom}%, ${height*.7*zoom}px)`;
    }
    graph.innerHTML=svg;
  }
  const opts=(id,values,chosen)=>el(id).replaceChildren(...values.map(([v,label])=>new Option(label,v,false,v===chosen)));
  function bits(i){return range(state.d.inputs).map(j=>(i>>j)&1).join('')}
  let observed,selectedDesign;
  el('check-use').onclick=async()=>{
    const d=state.d;
    const key=JSON.stringify(d);
    const button=el('check-use');
    button.disabled=true;observed=null;
    el('use').textContent=t('Reading public listings. The design stays local.','读取公共记录。设计保留在本地。','প্রকাশ্য তালিকা পড়া হচ্ছে। নকশা স্থানীয় থাকবে।');
    try{
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
      const res=await fetch('/api/community',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(16000)});
      if(!res.ok)throw Error();
      const {items,localOnly}=await res.json();
      if(key!==selectedDesign)return;
      if(localOnly){
        el('use').textContent=t('Sample board only. Public matches unavailable locally.','仅显示示例。无法在本地查询公开匹配。','নমুনা বোর্ড। স্থানীয়ভাবে প্রকাশ্য মিল দেখা যায় না।');
        return;
      }
      const tests={and:[2,'AND'],or:[2,'OR'],invert:[1,'NOT'],xor:[2,'XOR'],within:[8,'CAP'],majority:[3,'MAJ']};
      const missions=items.filter(m=>m.kind==='mission'&&Object.hasOwn(tests,m.task)&&tests[m.task][0]===d.inputs&&d.gates.length<=m.limit&&assess(d,tests[m.task][1]).matched===2**d.inputs);
      if(key!==selectedDesign)return;
      observed={observedAt:new Date().toISOString(),designSha256:hash,listed:items.some(m=>m.kind==='design'&&m.id===hash),missions};
      el('use').textContent=(observed.listed?t('Listed','已发布','তালিকাভুক্ত'):t('Unlisted','未发布','তালিকায় নেই'))+' · '+missions.length+t(' public missions matched. Actual adoption unknown.',' 项公共任务匹配。实际采用情况未知。','টি প্রকাশ্য মিশনের সাথে মিলেছে। ব্যবহারের তথ্য অজানা।');
    }catch{if(key===selectedDesign)el('use').textContent=t('Public evidence unavailable.','公开证据不可用。','প্রকাশ্য প্রমাণ পাওয়া যায়নি।')}
    finally{button.disabled=false}
  };
  function draw(){
    const key=JSON.stringify(state.d);
    if(selectedDesign!==key){selectedDesign=key;observed=null;el('use').textContent=''}
    drag=null;pending=null;tell('');
    const {d,target}=state;
    k%=2**d.inputs;
    selected=Math.min(selected,d.gates.length-1);
    opts('size',range(8).map(j=>[j+1,j+1]),d.inputs);
    stop();
    el('step').disabled=el('play').disabled=d.gates.length<2;
    opts('target',targets(d).map(s=>[s,s]),target);
    el('undo').disabled=!past.length;el('redo').disabled=!future.length;
    el('del').disabled=d.gates.length===1;el('add').disabled=d.gates.length>=64;
    el('bits').innerHTML=range(d.inputs).map(j=>`<button data-bit="${j}" aria-pressed="${!!((k>>j)&1)}">${letter(j)}<span>${(k>>j)&1}</span></button>`).join('');
    const r=assess(d,target);
    el('out').textContent='OUT = '+r.outputs[k];
    el('name').textContent=(r.mismatches.length?t('Custom','自定义','নিজস্ব'):target)+' · '+d.gates.length+' NAND';
    const cases=range(r.total).map(i=>parseInt(bits(i),2));
    el('preview').innerHTML='<table><thead><tr>'+range(d.inputs).map(i=>'<th>'+letter(i)+'</th>').join('')+
      '<th>OUT</th></tr></thead><tbody>'+
      cases.map(i=>`<tr data-case="${i}" class="${i===k?'current':''}">${[...bits(i)].map(v=>'<td>'+v+'</td>').join('')}<td>${r.outputs[i]}</td></tr>`).join('')+'</tbody></table>';
    el('score').textContent=`${r.matched}/${r.total} ${t('matched','匹配','মিলেছে')} · ${d.gates.length} NAND · ${t('Depth','深度','গভীরতা')} ${r.outputDepth} · ${t('Unused gates','未使用的门','অব্যবহৃত গেট')} ${r.unusedGates.length}`+
      (r.mismatches.length?' · '+t('First mismatch','首次不匹配','প্রথম অমিল')+' '+bits(r.mismatches[0]):'');
    el('rows').innerHTML=`<table><thead><tr><th>${range(d.inputs).map(letter).join('')}</th><th>${t('Expected','预期','প্রত্যাশিত')}</th><th>OUT</th></tr></thead><tbody>`+
      range(r.total).map(i=>`<tr><td><button data-k="${i}" aria-pressed="${k===i}">${bits(i)}</button></td><td>${r.expected[i]}</td><td>${r.outputs[i]} ${r.expected[i]===r.outputs[i]?'✓':'×'}</td></tr>`).join('')+'</tbody></table>';
    setSelection(selected);
    // Preserve the original serialization used by Copilot and Community.
    const detail=structuredClone(d);
    Object.defineProperties(detail,{
      design:{value:structuredClone(d)},target:{value:target},sample:{value:k},pos:{value:structuredClone(state.pos)}
    });
    window.dispatchEvent(new CustomEvent('tm-design',{detail}));
  }
  function rewire(j,m,v){
    if(state.d.gates[j][m]===v)return;
    if(v>=state.d.inputs+2+j)return tell(t('Choose an earlier signal.','请选择更早的信号。','আগের কোনো সংকেত বাছুন।'));
    const next=structuredClone(state);
    selected=j;next.d.gates[j][m]=v;commit(next);
  }
  for(const m of [0,1])el('in'+m).onchange=e=>rewire(selected,m,+e.target.value);
  el('selected').onchange=e=>{stop();inspect(+e.target.value)};
  function focusGate(){
    if(plane.hidden)return;
    const [x,y]=state.pos[selected];
    const center=new DOMPoint(x+54,y+36).matrixTransform(graph.getScreenCTM());
    const rect=plane.getBoundingClientRect();
    plane.scrollBy(center.x-rect.left-rect.width/2,center.y-rect.top-rect.height/2);
  }
  el('bits').onclick=e=>{
    const j=e.target.closest("button")?.dataset.bit;
    if(j!==undefined){toggle(+j);el('bits').children[j].focus()}
  };
  el('preview').onclick=e=>{
    const row=e.target.closest('[data-case]');
    if(row){k=+row.dataset.case;draw()}
  };
  el('rows').onclick=e=>{if(e.target.dataset.k!==undefined){k=+e.target.dataset.k;draw()}};
  el('undo').onclick=()=>{if(past.length){future.push(state);state=past.pop();draw()}};
  el('redo').onclick=()=>{if(future.length){past.push(state);state=future.pop();draw()}};
  el('size').onchange=e=>{
    const inputs=+e.target.value,base=state.d.inputs+2;
    if(state.d.gates.flat().some(i=>i>=inputs+2&&i<base)){
      e.target.value=state.d.inputs;return tell(t('Disconnect the removed inputs first.','请先断开待删除的输入。','আগে বাদ দেওয়া ইনপুটগুলোর সংযোগ খুলুন।'));
    }
    const gates=state.d.gates.map(pair=>pair.map(i=>i<base?i:i+inputs-state.d.inputs));
    commit(initial({inputs,gates},['CAP','NOT','MAJ'].includes(state.target)?'XOR':state.target));
  };
  el('target').onchange=e=>commit({...state,target:e.target.value});
  el('template').onchange=e=>{
    const choice=e.target.value;e.target.value='';
    if(choice==='1')load({inputs:2,gates:[[2,3]]},'NAND');
    if(choice==='2')load(xor);
    if(choice==='3')load({inputs:8,gates:compileConstruction('borrow-ripple').gates.map(({a,b})=>[a,b])},'CAP');
  };
  el('arrange').onclick=()=>{commit(initial(state.d,state.target));focusGate()};
  el('del').onclick=()=>{
    const v=selected+state.d.inputs+2;
    if(state.d.gates.flat().includes(v))return tell(t('Disconnect this gate first.','请先断开这个门。','আগে এই গেটের সংযোগ খুলুন।'));
    const next=structuredClone(state);
    next.pos.splice(selected,1);next.d.gates.splice(selected,1);
    next.d.gates=next.d.gates.map(pair=>pair.map(i=>i>v?i-1:i));
    commit(next);
  };
  function add(pos){
    if(state.d.gates.length>=64)return;
    const next=structuredClone(state);
    next.d.gates.push([selected+2+state.d.inputs,2]);
    selected=next.d.gates.length-1;
    next.pos.push(pos??initial(next.d).pos.at(-1));
    commit(next);focusGate();
  }
  const point=e=>{
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(graph.getScreenCTM().inverse());
    return {x,y};
  };
  function position(x,y){
    return [Math.min(50000,Math.max(124,x)),Math.min(50000,Math.max(12,y))];
  }
  function move(j,pos){
    const next=structuredClone(state);
    next.pos[j]=pos;
    selected=j;
    commit(next);
  }
  function toggle(j){
    k^=1<<j;
    draw();
  }
  function cancelFlat(){
    if(drag?.prev){state=drag.prev;selected=drag.selection}
    drag=null;pending=null;
    if(graph.hasAttribute('viewBox'))links();
  }
  function zoomOrigin(center){
    const rect=plane.getBoundingClientRect();
    return {zoom,x:center.x-rect.left,y:center.y-rect.top,left:plane.scrollLeft,top:plane.scrollTop};
  }
  function zoomFlat(start,ratio,dx=0,dy=0){
    scale(start.zoom*ratio,false);
    plane.scrollTo((start.left+start.x)*zoom/start.zoom-start.x-dx,
      (start.top+start.y)*zoom/start.zoom-start.y-dy);
  }
  pinchZoom(graph,center=>{
    cancelFlat();
    return zoomOrigin(center);
  },zoomFlat);
  graph.onwheel=e=>{
    if(drag||(!dialog.open&&!e.ctrlKey&&!e.metaKey))return;
    e.preventDefault();
    zoomFlat(zoomOrigin(e),Math.exp(-e.deltaY*.002));
  };
  graph.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    const {src,gate,dst,pin,bit}=e.target.dataset;
    graph.setPointerCapture(e.pointerId);
    drag={...point(e),pointer:e.pointerId,cx:e.clientX,cy:e.clientY};
    if(dst!==undefined&&pending!=null){
      drag.connect=[+dst,+pin,pending];
    }else if(src!==undefined){
      stop();drag.src=+src;
      pending=+src;
      links();
    }else{
      pending=null;
      if(gate!==undefined){
        stop();drag.j=+gate;drag.prev=state;drag.selection=selected;selected=+gate;state=structuredClone(state);
      }else if(bit!==undefined)drag.bit=+bit;
      else drag.scroll=[plane.scrollLeft,plane.scrollTop];
      links();
    }
  };
  graph.onpointermove=e=>{
    if(drag?.pointer!==e.pointerId)return;
    const dx=e.clientX-drag.cx,dy=e.clientY-drag.cy;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    if(drag.scroll){plane.scrollTo(drag.scroll[0]-dx,drag.scroll[1]-dy);return}
    const {x,y}=point(e);
    if(drag.j!==undefined){
      const [a,b]=drag.prev.pos[drag.j];
      state.pos[drag.j]=position(a+x-drag.x,b+y-drag.y);
    }else if(drag.src!==undefined)Object.assign(drag,{x,y});
    links();
  };
  graph.onpointerup=e=>{
    if(drag?.pointer!==e.pointerId)return;
    const {j,prev,bit,connect,moved,src}=drag;
    drag=null;
    if(j!==undefined){
      const next=state;state=prev;
      if(moved)commit(next);
      else setSelection(j);
    }else if(bit!==undefined&&!moved)toggle(bit);
    else if(connect&&!moved){
      pending=null;links();rewire(...connect);
    }else if(src!==undefined){
      const dest=document.elementFromPoint(e.clientX,e.clientY)?.dataset;
      if(moved)pending=null;
      links();
      if(dest?.dst!==undefined)rewire(+dest.dst,+dest.pin,src);
    }
  };
  graph.onlostpointercapture=e=>{
    if(drag?.pointer===e.pointerId)cancelFlat();
  };
  el('add').draggable=true;
  el('add').onclick=()=>add();
  el('add').ondragstart=e=>e.dataTransfer.setData('application/x-nand','nand');
  graph.ondragover=e=>e.preventDefault();
  graph.ondrop=e=>{
    e.preventDefault();
    if(e.dataTransfer.getData('application/x-nand')==='nand'){
      const {x,y}=point(e);add([Math.max(124,x-54),Math.max(12,y-36)]);
    }
  };
  el('import').onclick=()=>el('file').click();
  el('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    try{
      if(f.size>32000)throw Error();
      const doc=JSON.parse(await f.text());
      const d=validateDesign(doc.design??doc);
      const target=doc.target??'XOR';
      assess(d,target);load(d,target);
    }catch{tell(t('Invalid file. Use 1–8 inputs and 1–64 ordered NAND gates.','文件无效。请使用 1–8 个输入和 1–64 个有序与非门。','ভুল ফাইল। ১–৮টি ইনপুট ও ১–৬৪টি ক্রমানুসারে সাজানো NAND গেট ব্যবহার করুন।'))}
  };
  function receive(e){
    try{
      const d=validateDesign(e.detail);
      const selectedTarget=targets(d).includes(e.detail.target)?e.detail.target:targets(d).find(name=>assess(d,name).mismatches.length===0);
      load(d,selectedTarget,e.detail.sample,e.detail.pos,e.type==='tm-restore');
    }catch{tell(t('Invalid circuit','电路无效','ভুল সার্কিট'))}
  }
  window.addEventListener('tm-load',receive);
  window.addEventListener('tm-restore',receive);
  function download(name,data){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  el('download').onclick=()=>download('nand.json',{stage,design:state.d,target:state.target});
  el('evidence').onclick=async()=>{
    const r=assess(state.d,state.target);
    const bytes=encodeNandRecords(r.design.gates.map(([a,b])=>({a,b})));
    download('local-evidence.json',{...r,publicBoard:observed??null,netlist:bytesToHex(bytes),netlistSha256:await sha256Hex(bytes)});
  };
  draw();
}
