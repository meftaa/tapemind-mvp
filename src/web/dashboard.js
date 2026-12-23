// Procedural Strata / Lattice background, with Orbit during generation.
export function scene(hero,t){
  const canvas=document.createElement('canvas'),video=document.createElement('video'),toggle=document.createElement('button');
  hero.prepend(canvas,video);
  canvas.setAttribute('aria-hidden','true');
  video.setAttribute('aria-hidden','true');
  video.muted=video.defaultMuted=video.loop=video.playsInline=true;
  video.poster='/src/web/forge.webp';
  video.src='/src/web/forge.webm';
  video.onerror=()=>{const image=new Image();image.alt='';image.src=video.poster;image.className='tm-backup';video.replaceWith(image)};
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
    toggle.textContent=pause?'▶':'Ⅱ';
    toggle.title=pause?t('Play motion','播放动画','অ্যানিমেশন চালান'):t('Pause motion','暂停动画','অ্যানিমেশন থামান');
    toggle.setAttribute('aria-label',toggle.title);
    const run=!pause&&visible&&!document.hidden;
    if(run&&hero.getAttribute('aria-busy')!=='true')video.play().catch(()=>{});
    else video.pause();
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
  const [{assess},{describeCircuit,readApp}]=await Promise.all([import('./builder.js'),import('./apps.js')]);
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
    try{for(const item of JSON.parse(read('tm.projects.v3')||'[]').slice(0,3)){
      data.push([item.name+' · v'+item.version,assess(item.design,item.target)]);
    }}catch{}
    const top=node(table,'div','tm-table-head');
    node(top,'h2','',data.length?t('Recent projects','最近项目','সাম্প্রতিক প্রকল্প'):t('Example circuits','示例电路','নমুনা সার্কিট'));
    link(top,'projects',t('Projects ↗','项目 ↗','প্রকল্প ↗'));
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
  window.addEventListener('hashchange',refresh);window.addEventListener('storage',refresh);refresh();
}
