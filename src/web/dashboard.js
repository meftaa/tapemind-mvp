import {workspace} from './cloud.js';
import {describeCircuit,readApp,appHash} from './apps.js';
import {assess} from './builder.js';
import {boardModel} from './board.js';
import './chip/tapemind-chip.js';
import {attachSpin} from './chip/spin.js';

// Procedural Strata / Lattice background, with Orbit during generation.
export function scene(hero,t){
  const canvas=document.createElement('canvas'),toggle=document.createElement('button');
  hero.prepend(canvas);
  const art=document.createElement('div');
  art.className='tm-chip-art';
  const chip=document.createElement('tapemind-chip');
  art.append(chip);
  hero.append(art);
  attachSpin(art,chip,t);
  canvas.setAttribute('aria-hidden','true');
  toggle.type='button';toggle.className='tm-playback';hero.append(toggle);
  const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  let pause=motion.matches,visible=false,job=0,w,h,last=0,time=0,x=0,y=0,a=0,b=0;
  function draw(){
    if(!w||!h||!ctx)return;
    const dark=document.documentElement.dataset.theme==='dark';
    const busy=hero.getAttribute('aria-busy')==='true';
    const {sin,cos,PI}=Math;
    ctx.clearRect(0,0,w,h);
    const small=w<690,cx=small?w*.5:w*.76,cy=small?128:h*.5;
    ctx.lineWidth=.85;
    ctx.fillStyle=ctx.strokeStyle=dark?'#91f2ca':'#00776f';
    if(busy){
      const r=Math.min(w*.204,h*.4,small?117:240);
      for(let i=0;i<96;i++)for(let j=0;j<24;j++){
        const u=i*PI/48+time*.38,v=j*PI/12+time*1.9+u*3;
        const l=r*(1+.21*cos(v)),X=l*cos(u),Y=l*sin(u)*.62+r*.26*sin(v);
        ctx.globalAlpha=.48+.4*cos(v);
        ctx.beginPath();ctx.arc(cx+X*.93+Y*.36,cy+Y*.93-X*.36,1.45,0,2*PI);ctx.fill();
      }
    }else{
      const n=dark?78:32,steps=dark?130:64;
      let prev=[];
      for(let i=0;i<=n;i++){
        const z=i/n-.5,pts=[];
        ctx.beginPath();
        for(let j=0;j<=steps;j++){
          const u=j/steps,U=u-.73;
          const px=u*w+z*a*30;
          const wave=sin(u*10+time*.54+z*3+a*.7)*.11+cos(u*16-time*.42+z*5)*.057;
          const yy=dark?.92-.52*u+.45*z+wave+z*sin(u*9+time*.34)*.25:
            .49+z*cos(5*U+time*.33+a)*.76+wave+U*b*.24;
          const py=(small?262:h)*yy+24*b*sin(u*4);
          pts.push([px,py]);ctx.lineTo(px,py);
        }
        ctx.globalAlpha=dark?.24+.18*sin(i*.13+time):.24;ctx.stroke();
        if(!dark&&i){
          ctx.beginPath();
          pts.forEach(([X,Y],j)=>{ctx.moveTo(...prev[j]);ctx.lineTo(X,Y);if(j%2===0&&i%2===0)ctx.fillRect(X-1.3,Y-1.3,2.6,2.6)});
          ctx.globalAlpha=.15;ctx.stroke();
        }
        prev=pts;
      }
    }
    ctx.globalAlpha=1;
  }
  function tick(now){
    if(now-last>=32){
      time+=Math.min(60,now-last)/1000;last=now;
      a+=(x-a)*.1;b+=(y-b)*.1;draw();
    }
    job=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(job);
    toggle.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="'+(pause?'M7 4L20 12L7 20Z':'M5 4H10V20H5ZM14 4H19V20H14Z')+'"/></svg>';
    toggle.title=pause?t('Play motion','播放动画','অ্যানিমেশন চালান'):t('Pause motion','暂停动画','অ্যানিমেশন থামান');
    toggle.setAttribute('aria-label',toggle.title);
    const run=!pause&&visible&&!document.hidden;
    art.inert=hero.getAttribute('aria-busy')==='true';
    chip.toggleAttribute('paused',!run||hero.getAttribute('aria-busy')==='true');
    chip.toggleAttribute('play',!pause);
    draw();if(run)job=requestAnimationFrame(tick);
  }
  toggle.onclick=()=>{pause=!pause;sync()};
  motion.onchange=()=>{pause=motion.matches;sync()};
  hero.addEventListener('pointermove',e=>{
    const rect=hero.getBoundingClientRect();x=(e.clientX-rect.left)/w*2-1;y=(e.clientY-rect.top)/h*2-1;
  });
  hero.addEventListener('pointerleave',()=>{x=y=0});
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  new MutationObserver(sync).observe(hero,{attributes:true,attributeFilter:['aria-busy']});
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(hero);
  new ResizeObserver(()=>{
    const d=Math.min(devicePixelRatio,2);
    w=hero.clientWidth;h=hero.clientHeight;canvas.width=w*d;canvas.height=h*d;
    ctx?.setTransform(d,0,0,d,0,0);draw();
  }).observe(hero);
  sync();
}

export async function dashboard(parent,t,node,link,read){
  const table=node(parent,'article'),check=node(parent,'article');
  function display(r){
    check.replaceChildren();
    const top=node(check,'div','tm-table-head');
    node(top,'h2','',t('Verification','验证','যাচাই'));
    node(top,'strong','',r.matched+' / '+r.total);
    node(check,'p','',r.target+' · '+t('Local truth table','本地真值表','স্থানীয় ট্রুথ টেবিল'));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 86');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    const step=354/r.total;
    path.setAttribute('d','M3 '+(r.outputs[0]==='1'?12:72)+Array.from(r.outputs,v=>'v0 V'+(v==='1'?12:72)+' h'+step).join(' '));
    path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.25');
    svg.append(path);check.append(svg);
    node(check,'small','',t('Output','输出','আউটপুট')+' · '+r.outputs.slice(0,24).split('').join(' ')+(r.total>24?' …':''));
  }
  function refresh(){
    if(parent.closest('[hidden]'))return;
    table.replaceChildren();
    let data=[];
    try{for(const item of (workspace()?.projects??JSON.parse(read('tm.projects.v3')||'[]')).slice(0,3)){
      data.push([item.name+' · v'+item.version,assess(item.design,item.target)]);
    }}catch{}
    const top=node(table,'div','tm-table-head');
    node(top,'h2','',data.length?t('Recent projects','最近项目','সাম্প্রতিক প্রকল্প'):t('Example circuits','示例电路','নমুনা সার্কিট'));
    link(top,'projects',t('Projects','项目','প্রকল্প'));
    if(!data.length)for(const label of ['XOR','Majority','4-input AND']){
      const app=readApp(describeCircuit(label,t),t);
      data.push([label,assess(app.design,app.target)]);
    }
    const rows=data.map(([name,r])=>{
      const row=node(table,'button','tm-project-row');row.type='button';
      node(row,'b','',name);node(row,'span','',r.nandCount+' NAND');
      node(row,'strong','',r.matched+' / '+r.total);
      row.onclick=()=>{
        for(const el of rows)el.setAttribute('aria-pressed',String(el===row));
        display(r);
      };return row;
    });
    rows[0].onclick();
  }
  window.addEventListener('tm-workspace',refresh);
  window.addEventListener('tm-projects-imported',refresh);
  window.addEventListener('hashchange',refresh);window.addEventListener('storage',refresh);refresh();
}

// Generate diagrams from the same gate list and pin order used in the editor.
function thumbnail({design,sample}){
  const {inputs,gates}=design;
  const levels=Array(inputs+2).fill(0);
  const values=[0,1,...Array.from({length:inputs},(_,i)=>(sample>>i)&1)];
  for(const [a,b] of gates){
    levels.push(1+Math.max(levels[a],levels[b]));
    values.push(1-(values[a]&values[b]));
  }
  const {nodes,wires,width,height}=boardModel(design,values,[],levels);
  const traces=wires.map(({points,value})=>
    `<polyline points="${points.join(' ')}" class="tg-${value}"/>`).join('');
  const components=nodes.map(({type,x,y,value})=>{
    if(type!=='gate')return `<circle class="tg-${value}" cx="${x}" cy="${y}" r="16"/>`;
    return `<g class="tg-${value}" transform="translate(${x},${y})">
      <path d="M-46 -36H2A36 36 0 0 1 2 36H-46Z"/><circle cx="48" r="9"/></g>`;
  }).join('');
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height+12}">${traces}${components}</svg>`;
}

function counterTemplate(card,t,node){
  const preview=node(card,'div','tg-preview');
  node(card,'h2','',t('2-bit counter','2 位计数器','২-বিট কাউন্টার'));
  node(card,'p','',t('Step through four states. The simulator stores the two bits between ticks.','逐步查看四种状态。模拟器在时钟节拍之间保存这两位。','চারটি অবস্থা দেখুন। সিমুলেটর দুই টিকের মাঝে দুটি বিট রাখে।'));
  const equation=node(card,'div','tg-sample');
  const state=node(equation,'output');
  state.setAttribute('aria-live','polite');
  const actions=node(card,'div','tg-actions');
  const tick=node(actions,'button','primary',t('Tick clock','时钟步进','ঘড়ি এগিয়ে নিন'));
  const reset=node(actions,'button','',t('Reset','重置','রিসেট'));
  const invert=readApp(describeCircuit('NOT')),xor=readApp(describeCircuit('XOR'));
  const low=assess(invert.design,invert.target).outputs;
  const high=assess(xor.design,xor.target).outputs;
  let count=0;
  function show(){
    state.textContent='Q1 Q0 = '+count.toString(2).padStart(2,'0')+'  ·  '+count+' / 3';
    preview.innerHTML=`<svg aria-hidden="true" viewBox="0 0 400 140">
      <rect x="${65+count*78}" width="78" height="140" rx="10"/>
      <text x="5" y="49">Q1</text><text x="5" y="116">Q0</text>
      <path d="M65 56 h156 v-40 h156 M65 123 h78 v-40 h78 v40 h78 v-40 h78"/>
    </svg>`;
  }
  tick.onclick=()=>{count=Number(high[count])*2+Number(low[count&1]);show()};
  reset.onclick=()=>{count=0;show()};
  show();
}

export function templates(root,t,node){
  node(root,'h1','',t('Templates','模板','টেমপ্লেট'));
  node(root,'p','',t('Try the inputs here. Open a circuit in Builder to change its wiring.','在这里测试输入。在构建器中打开电路可更改接线。','এখানে ইনপুট পরীক্ষা করুন। সংযোগ বদলাতে বিল্ডারে সার্কিট খুলুন।'));
  const grid=node(root,'div','tg-grid');
  const items=[
    ['XOR',t('Exactly one input is on.','仅一个输入为 1。','শুধু একটি ইনপুট চালু।'),1],
    ['AND',t('Both inputs are on.','两个输入均为 1。','দুটি ইনপুটই চালু।'),3],
    ['OR',t('At least one input is on.','至少一个输入为 1。','অন্তত একটি ইনপুট চালু।'),2],
    ['Majority',t('Two or more of three votes are yes.','三票中至少两票同意。','তিনটি ভোটের অন্তত দুটি হ্যাঁ।'),5],
    ['Limit 10',t('Allow amounts at or below the limit.','仅允许不超过上限的金额。','সীমার সমান বা কম হলে অনুমতি দিন।'),168]
  ];
  for(const [rule,description,sample] of items){
    const app=readApp(describeCircuit(rule,t),t);
    app.sample=sample;
    const report=assess(app.design,app.target);
    const card=node(grid,'article'),preview=node(card,'div','tg-preview');
    const head=node(card,'div','tg-head');
    node(head,'h2','',app.id==='custom'?rule:app.title);
    node(head,'small','',report.nandCount+' NAND');
    node(card,'p','',description);
    const controls=node(card,'div','tg-sample'),fields=[];
    const numeric=app.target==='CAP';
    for(const [i,name] of app.labels.entries()){
      if(numeric){
        const select=node(controls,'select');
        select.setAttribute('aria-label',name);
        for(let v=0;v<16;v++)select.add(new Option(name+' '+v,v));
        select.value=String((app.sample>>(4*i))&15);
        select.onchange=()=>{
          app.sample=(app.sample&~(15<<(4*i)))|(+select.value<<(4*i));
          refresh();
        };
      }else{
        const field=node(controls,'button');
        field.onclick=()=>{app.sample^=1<<i;refresh()};
        fields.push(field);
      }
    }
    const out=node(controls,'output');
    out.setAttribute('aria-live','polite');
    const actions=node(card,'div','tg-actions');
    const open=node(actions,'button','primary',t('Open in Builder','在构建器中打开','বিল্ডারে খুলুন'));
    open.onclick=()=>window.dispatchEvent(new CustomEvent('tm-load',{detail:{...structuredClone(app.design),target:app.target,sample:app.sample}}));
    const simulate=node(actions,'a','',t('Simulate','模拟','সিমুলেট করুন'));
    function refresh(){
      fields.forEach((field,i)=>{
        const bit=(app.sample>>i)&1;
        field.textContent=app.labels[i]+' '+bit;
        field.setAttribute('aria-pressed',String(!!bit));
      });
      preview.innerHTML=thumbnail(app);
      simulate.href=appHash(app);
      out.textContent='OUT '+report.outputs[app.sample];
    }
    refresh();
  }
  counterTemplate(node(grid,'article','tg-counter'),t,node);
}
