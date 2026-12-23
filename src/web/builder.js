import {mountBoard} from './board.js';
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
  const pos=d.gates.map((_,i)=>{
    const depth=levels[d.inputs+2+i];
    count[depth]=(count[depth]||0)+1;
    return [140+(depth-1)*170,65+(count[depth]-1)*110];
  });
  return {d,target,pos};
}
export function mount(root,zh=false){
  const t=(en,cn)=>zh?cn:en;
  root.classList.add('builder');
  root.innerHTML=`
    <small>TAPEMIND / NAND · ${stage}</small><h1>${t('Circuit builder','电路编辑器')}</h1>
    <p id="b-guidance"></p>
    <article>
    <div class="b-tools"><button id="b-add" class="primary">+ NAND</button><button id="b-undo">${t('Undo','撤销')}</button><button id="b-redo">${t('Redo','重做')}</button>
    <button id="b-arrange">${t('Auto layout','自动布局')}</button>
    <select id="b-template" aria-label="${t('Load circuit','载入电路')}">
    <option value="">${t('Load circuit…','载入电路…')}</option>
    <option value="1">${t('Start with one gate','从一个门开始')}</option><option value="2">XOR</option><option value="3">${t('4-bit spending cap','4 位消费上限')}</option></select></div>
    <div class="b-tools"><label>${t('Inputs','输入')} <select id="b-size"></select></label><div id="b-bits"></div><strong id="b-out"></strong></div>
    <div class="b-tools">
      <button id="b-spatial">3D</button><button id="b-flat">2D</button>
      <div id="b-camera">
        <button id="b-left" aria-label="${t('Rotate left','向左旋转')}">↶</button>
        <button id="b-right" aria-label="${t('Rotate right','向右旋转')}">↷</button>
        <button id="b-zoomout" aria-label="${t('Zoom out','缩小')}">−</button>
        <button id="b-in" aria-label="${t('Zoom in','放大')}">+</button>
        <button id="b-pan" aria-pressed="false">${t('Pan','平移')}</button>
        <button id="b-fit">${t('Reset view','重置视图')}</button>
      </div>
    </div>
    <canvas id="b-board" role="img" tabindex="0" aria-describedby="b-reading" aria-label="${t('3D NAND circuit. Arrows rotate, plus and minus zoom, Home resets.','三维与非门电路。方向键旋转，加减键缩放，Home 重置。')}"></canvas>
    <div class="b-plane" tabindex="0"><svg xmlns="http://www.w3.org/2000/svg" aria-label="NAND" id="b-graph"></svg></div>
    <div class="b-tools">
      <button id="b-play">${t('Play gates','播放')}</button>
      <button id="b-step">${t('Next gate','下一门')}</button>
      <div id="b-reading" role="status"></div>
    </div>
    <div class="b-tools"><label>${t('Gate','门')} <select id="b-selected"></select></label>
    <label>IN 1 <select id="b-in0"></select></label><label>IN 2 <select id="b-in1"></select></label>
    <button id="b-del">${t('Delete gate','删除门')}</button></div>
    <p id="b-info" role="status"></p>
    <div class="b-tools"><button id="b-download">${t('Export JSON','导出 JSON')}</button>
    <button id="b-import">${t('Import JSON','导入 JSON')}</button><input type="file" id="b-file" accept=".json" hidden></div></article>
    <article><small>${stage}</small>
    <h2>${t('Proof of Useful Circuit','电路实用性证据')}</h2>
    <label>${t('Compare against','验证目标')} <select id="b-target"></select></label>
    <p id="b-score" role="status"></p>
    <p>${t('All inputs checked locally. XOR means odd parity. The 4-bit cap compares A–D with E–H, low bit first. External use, adoption and savings are unknown.','穷举本地输入。XOR 表示奇校验。4 位上限比较 A–D 和 E–H，低位在前。外部使用量、采用率和节省金额未知。')}</p>
    <button id="b-check-use">${t('Check public mission matches','查看公共任务匹配')}</button>
    <p id="b-use" role="status"></p>
    <button id="b-evidence"  class="primary">${t('Export evidence','导出证据')}</button>
    <details><summary>${t('Truth table · choose an input','真值表 · 选择输入')}</summary><div id="b-rows"></div></details></article>`;
  const el=id=>root.querySelector('#b-'+id);
  const letter=i=>String.fromCharCode(65+i);
  const graph=el('graph'),plane=graph.parentElement;
  let state=initial(xor),k=0,selected=0,past=[],future=[],drag=null;
  let timer=null;
  function stop(){
    clearInterval(timer);
    timer=null;
    el('play').textContent=t('Play gates','播放');
  }
  function setSelection(j){
    selected=j;
    opts('selected',state.d.gates.map((_,i)=>[i,'G'+(i+1)]),j);
    for(const m of [0,1])opts('in'+m,pins().slice(0,state.d.inputs+2+j).map((name,i)=>[i,name]),state.d.gates[j][m]);
    links();
    board(state.d,signals(state.d,k),pins(),depths(state.d),j);
  }
  function inspect(j){
    setSelection(j);
    if(!plane.hidden)focusGate();
  }
  const board=mountBoard(root,j=>{stop();inspect(j)},t);
  el('play').onclick=()=>{
    if(timer!==null){stop();return}
    inspect(selected===state.d.gates.length-1?0:selected);
    el('play').textContent=t('Pause','暂停');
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
  function load(d,target){
    selected=k=0;commit(initial(validateDesign(d),target));plane.scrollTo(0,0);
  }
  function pins(){
    const {d}=state;
    return range(d.inputs+2).map(i=>i<2?String(i):letter(i-2)).concat(d.gates.map((_,j)=>'G'+(j+1)));
  }
  function links(){
    const s=signals(state.d,k),names=pins(),base=state.d.inputs+2;
    const positions=range(base).map(i=>[22,16+i*59]).concat(state.pos);
    const xout=i=>positions[i][0]+(i<base?65:108);
    const yout=i=>positions[i][1]+(i<base?20:36);
    const path=(i,x,y)=>`M ${xout(i)} ${yout(i)} C ${xout(i)+30} ${yout(i)}, ${x-30} ${y}, ${x} ${y}`;
    let svg='';
    state.d.gates.forEach((pair,j)=>{
      const [x,y]=state.pos[j];
      pair.forEach((i,m)=>{svg+=`<path d="${path(i,x,y+18+m*36)}" class="b-${s[i]}"/>`});
    });
    positions.forEach(([x,y],i)=>{
      const gate=i>=base,j=i-base,w=gate?108:65,h=gate?72:40;
      svg+=`<g transform="translate(${x},${y})">
      <rect width="${w}" height="${h}" rx="10" class="${gate&&selected===j?'chosen':''}" ${gate?'data-gate="'+j+'"':''}/>
      <text x="${w/2}" y="${gate?29:25}">${i===s.length-1?'OUT · ':''}${names[i]} ${s[i]}</text>
      ${gate?'<text x="54" y="51">NAND</text>':''}
      <circle cx="${w}" cy="${h/2}" r="10" data-src="${i}" class="b-${s[i]}"/>`;
      if(gate)for(let m=0;m<2;m++)svg+=`<circle cx="0" cy="${18+m*36}" r="11" data-dst="${j}" data-pin="${m}" class="b-${s[state.d.gates[j][m]]}"/>`;
      svg+='</g>';
    });
    if(drag?.src!==undefined)svg+=`<path class="b-wire" d="${path(drag.src,drag.x,drag.y)}"/>`;
    graph.setAttribute('width',Math.max(plane.clientWidth-2,460,...state.pos.map(a=>a[0]+180)));
    graph.setAttribute('height',Math.max(310,base*59+20,...state.pos.map(a=>a[1]+128)));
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
    el('use').textContent=t('Reading public listings. The design stays local.','读取公共记录。设计保留在本地。');
    try{
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
      const res=await fetch('/api/community',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(16000)});
      if(!res.ok)throw Error();
      const {items}=await res.json();
      const tests={and:[2,'AND'],or:[2,'OR'],invert:[1,'NOT'],xor:[2,'XOR'],within:[8,'CAP'],majority:[3,'MAJ']};
      const missions=items.filter(m=>m.kind==='mission'&&Object.hasOwn(tests,m.task)&&tests[m.task][0]===d.inputs&&d.gates.length<=m.limit&&assess(d,tests[m.task][1]).matched===2**d.inputs);
      if(key!==selectedDesign)return;
      observed={observedAt:new Date().toISOString(),designSha256:hash,listed:items.some(m=>m.kind==='design'&&m.id===hash),missions};
      el('use').textContent=(observed.listed?t('Listed','已发布'):t('Unlisted','未发布'))+' · '+missions.length+t(' public missions matched. Actual adoption unknown.',' 项公共任务匹配。实际采用情况未知。');
    }catch{if(key===selectedDesign)el('use').textContent=t('Public evidence unavailable.','公开证据不可用。')}
    finally{button.disabled=false}
  };
  function draw(){
    const key=JSON.stringify(state.d);
    if(selectedDesign!==key){selectedDesign=key;observed=null;el('use').textContent=''}
    drag=null;tell('');
    const {d,target}=state;
    k%=2**d.inputs;
    selected=Math.min(selected,d.gates.length-1);
    opts('size',range(8).map(j=>[j+1,j+1]),d.inputs);
    stop();
    el('step').disabled=el('play').disabled=d.gates.length<2;
    opts('target',targets(d).map(s=>[s,s]),target);
    el('undo').disabled=!past.length;el('redo').disabled=!future.length;
    el('del').disabled=d.gates.length===1;el('add').disabled=d.gates.length>=64;
    el('bits').innerHTML=range(d.inputs).map(j=>`<button data-bit="${j}" aria-pressed="${!!((k>>j)&1)}">${letter(j)} ${(k>>j)&1}</button>`).join('');
    const r=assess(d,target);
    el('out').textContent='OUT '+r.outputs[k];
    el('score').textContent=`${r.matched}/${r.total} ${t('matched','匹配')} · ${d.gates.length} NAND · ${t('Depth','深度')} ${r.outputDepth} · ${t('Unused gates','未使用的门')} ${r.unusedGates.length}`+
      (r.mismatches.length?' · '+t('First mismatch','首次不匹配')+' '+bits(r.mismatches[0]):'');
    el('rows').innerHTML=`<table><thead><tr><th>${range(d.inputs).map(letter).join('')}</th><th>${t('Expected','预期')}</th><th>OUT</th></tr></thead><tbody>`+
      range(r.total).map(i=>`<tr><td><button data-k="${i}" aria-pressed="${k===i}">${bits(i)}</button></td><td>${r.expected[i]}</td><td>${r.outputs[i]} ${r.expected[i]===r.outputs[i]?'✓':'×'}</td></tr>`).join('')+'</tbody></table>';
    setSelection(selected);
    // Preserve the original serialization used by Copilot and Community.
    const detail=structuredClone(d);
    Object.defineProperties(detail,{
      design:{value:structuredClone(d)},target:{value:target},sample:{value:k}
    });
    window.dispatchEvent(new CustomEvent('tm-design',{detail}));
  }
  function rewire(j,m,v){
    if(v>=state.d.inputs+2+j)return tell(t('Choose an earlier signal.','请选择更早的信号。'));
    const next=structuredClone(state);
    selected=j;next.d.gates[j][m]=v;commit(next);
  }
  for(const m of [0,1])el('in'+m).onchange=e=>rewire(selected,m,+e.target.value);
  el('selected').onchange=e=>{stop();inspect(+e.target.value)};
  function focusGate(){
    const [x,y]=state.pos[selected];
    plane.scrollTo(Math.max(0,x-plane.clientWidth/2+54),Math.max(0,y-110));
  }
  el('bits').onclick=e=>{
    const j=e.target.dataset.bit;
    if(j!==undefined){k^=1<<j;draw();el('bits').children[j].focus()}
  };
  el('rows').onclick=e=>{if(e.target.dataset.k!==undefined){k=+e.target.dataset.k;draw()}};
  el('undo').onclick=()=>{if(past.length){future.push(state);state=past.pop();draw()}};
  el('redo').onclick=()=>{if(future.length){past.push(state);state=future.pop();draw()}};
  el('size').onchange=e=>{
    const inputs=+e.target.value,base=state.d.inputs+2;
    if(state.d.gates.flat().some(i=>i>=inputs+2&&i<base)){
      e.target.value=state.d.inputs;return tell(t('Disconnect the removed inputs first.','请先断开待删除的输入。'));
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
    if(state.d.gates.flat().includes(v))return tell(t('Disconnect this gate first.','请先断开这个门。'));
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
    const rect=graph.getBoundingClientRect();
    return {x:Math.round(e.clientX-rect.left),y:Math.round(e.clientY-rect.top)};
  };
  graph.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    const {src,gate}=e.target.dataset;
    if(src===undefined&&gate===undefined)return;
    stop();graph.setPointerCapture(e.pointerId);
    drag={...point(e),pointer:e.pointerId};
    if(src!==undefined)drag.src=+src;
    else{drag.j=+gate;drag.prev=state;selected=+gate;state=structuredClone(state)}
  };
  graph.onpointermove=e=>{
    if(drag?.pointer!==e.pointerId)return;
    const {x,y}=point(e);
    if(drag.j!==undefined){
      const [a,b]=drag.prev.pos[drag.j];state.pos[drag.j]=[Math.max(124,a+x-drag.x),Math.max(12,b+y-drag.y)];
    }else Object.assign(drag,{x,y});
    links();
  };
  graph.onpointerup=e=>{
    if(drag?.pointer!==e.pointerId)return;
    if(drag.j!==undefined){
      const next=state;state=drag.prev;commit(next);
    }else{
      const dest=document.elementFromPoint(e.clientX,e.clientY)?.dataset;
      const v=drag.src;drag=null;links();
      if(dest?.dst!==undefined)rewire(+dest.dst,+dest.pin,v);
    }
  };
  graph.onlostpointercapture=e=>{
    if(drag?.pointer!==e.pointerId)return;
    state=drag.prev??state;draw();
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
    }catch{tell(t('Invalid file. Use 1–8 inputs and 1–64 ordered NAND gates.','文件无效。请使用 1–8 个输入和 1–64 个有序与非门。'))}
  };
  window.addEventListener('tm-load',e=>{
    try{
      const d=validateDesign(e.detail);
      const selectedTarget=targets(d).includes(e.detail.target)?e.detail.target:targets(d).find(name=>assess(d,name).mismatches.length===0);
      load(d,selectedTarget);
      if(Number.isInteger(e.detail.sample)&&e.detail.sample>=0&&e.detail.sample<2**d.inputs){
        k=e.detail.sample;draw();
      }
    }catch{tell(t('Invalid circuit','电路无效'))}
  });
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
