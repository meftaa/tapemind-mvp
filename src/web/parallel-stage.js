// The four views share one circuit report. Rendering never changes a result.
export function mountStage(stage,t,ico,agentSelected){
  const names=[t('Design agent','设计助手','ডিজাইন এজেন্ট'),t('Impact agent','影响助手','প্রভাব এজেন্ট'),
    t('Replay agent','回放助手','রিপ্লে এজেন্ট'),t('Risk agent','风险助手','ঝুঁকি এজেন্ট')];
  const icons=['workflow','arena','radar','gate3'];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const hint=t('Choose an agent to see its findings.','选择助手查看分析结果。','ফলাফল দেখতে একজন এজেন্ট বেছে নিন।');
  stage.innerHTML=`
    <div class="pr-stage-head">
      <h2>${t('Agent workspace','助手工作区','এজেন্ট ওয়ার্কস্পেস')}</h2>
      <button id="pr-motion" hidden></button>
    </div>
    <div class="pr-team" role="group" aria-label="${hint}">
      <div class="pr-art">
        <img alt="" width="1120" height="648" loading="lazy" src="/src/web/parallel-agents.webp">
        <canvas hidden aria-hidden="true"></canvas>
      </div>
      ${names.map((name,i)=>`<button class="pr-agent" data-role="${i}" aria-controls="pr-insight">
        <span>${ico(icons[i])}${name}</span><small></small><strong></strong>
      </button>`).join('')}
    </div>
    <div class="pr-stage-foot">
      <div id="pr-insight"><b></b><p id="pr-summary"></p></div>
      <button id="pr-jump">${t('Ask Parallel SI','咨询 Parallel SI','Parallel SI-কে জিজ্ঞেস করুন')}${ico('next')}</button>
    </div>`;
  const buttons=[...stage.querySelectorAll('.pr-agent')],art=stage.querySelector('.pr-art');
  const canvas=art.querySelector('canvas'),poster=art.querySelector('img'),toggle=stage.querySelector('#pr-motion');
  const title=stage.querySelector('#pr-insight b'),summary=stage.querySelector('#pr-summary');
  let active=1,visible=false,animate=!motion.matches,load,render,frame,last=0,time=1.2,angle=0,drag;
  let details=[];
  function focusAgent(i){
    active=i;
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    title.textContent=names[i];
    summary.textContent=details[i]||'';
    redraw();
  }
  function choose(i){
    agentSelected();
    focusAgent(i);
  }
  buttons.forEach((b,i)=>{b.title=hint;b.onclick=()=>choose(i)});
  function setAgent(i,label,value){
    buttons[i].querySelector('small').textContent=label;
    buttons[i].querySelector('strong').textContent=value;
  }
  function showCase(row,index,total){
    setAgent(2,t('Test case ','用例 ','পরীক্ষা ')+(index+1)+' / '+total,
      t('Output ','输出 ','আউটপুট ')+row.a+' → '+row.b);
    const values=row.signalsA.slice(2,2+inputCount).map((v,i)=>String.fromCharCode(65+i)+'='+v).join(', ');
    details[2]=t('With '+values+', the original gives '+row.a+' and the test gives '+row.b+'.',
      '输入 '+values+' 时，原始输出为 '+row.a+'，测试输出为 '+row.b+'。',
      values+' দিলে মূল আউটপুট '+row.a+' এবং পরীক্ষার আউটপুট '+row.b+'।');
    if(row.k!==row.altK){
      const changed=row.signalsB.slice(2,2+inputCount).flatMap((v,i)=>v===row.signalsA[i+2]?[]:[String.fromCharCode(65+i)+'='+v]);
      details[2]+=' '+t('Changed pins','变化的输入','বদলানো পিন')+' · '+changed.join(', ')+'.';
    }
    if(active===2)summary.textContent=details[2];
  }
  let inputCount=0;
  function showReport(report,chip,description,impact){
    const {matches,totalCases,alternativeMatches,changed,total,depth,unused}=report;
    inputCount=chip.design.inputs;
    setAgent(0,chip.target||t('Custom chip','自定义芯片','নিজের চিপ'),chip.design.gates.length+' NAND');
    setAgent(1,description,changed+' / '+total+' '+t('changed','有变化','বদলেছে'));
    setAgent(3,matches===null?t('Unused gates','未使用的门','অব্যবহৃত গেট'):t('Target matches','符合目标','লক্ষ্যের সাথে মিল'),
      matches===null?String(unused.length):matches+' → '+alternativeMatches);
    details[0]=t('Your chip has '+inputCount+' inputs and '+depth+' NAND levels. '+unused.length+' gates do not feed the output.',
      '芯片有 '+inputCount+' 个输入，输出路径经过 '+depth+' 层与非门。未连接到输出的门有 '+unused.length+' 个。',
      'চিপে '+inputCount+'টি ইনপুট এবং '+depth+'টি NAND স্তর আছে। '+unused.length+'টি গেট আউটপুটে যুক্ত নেই।');
    details[1]=impact;
    details[3]=matches===null?t('No target set. Choose a target in Builder to check correctness.','尚未设置目标。请在编辑器中选择目标规则。','সঠিকতা যাচাই করতে বিল্ডারে লক্ষ্য বেছে নিন।'):
      t('Across all '+totalCases+' inputs, '+(totalCases-matches)+' originally miss the target and '+(totalCases-alternativeMatches)+' miss it in this test.',
        '全部 '+totalCases+' 种输入中，原始电路有 '+(totalCases-matches)+' 种不符合目标，测试后有 '+(totalCases-alternativeMatches)+' 种。',
        'মোট '+totalCases+'টি ইনপুটের মধ্যে মূল চিপে '+(totalCases-matches)+'টি এবং পরীক্ষায় '+(totalCases-alternativeMatches)+'টি ফল লক্ষ্যের সঙ্গে মেলেনি।');
    focusAgent(1);
  }
  function showMotion(){
    toggle.innerHTML=ico(animate?'pause':'play')+(animate?t('Pause 3D','暂停动画','3D থামান'):t('Play 3D','播放动画','3D চালান'));
    toggle.title=animate?t('Pause animation','暂停动画','অ্যানিমেশন থামান'):t('Play animation','播放动画','অ্যানিমেশন চালান');
  }
  function fallback(){
    frame&&cancelAnimationFrame(frame);frame=0;
    render=null;canvas.hidden=true;poster.hidden=false;toggle.hidden=true;
  }
  function draw(now){
    frame=0;
    if(!visible||document.hidden||!render)return;
    if(!last||now-last>=1000/24){
      if(last&&animate)time+=Math.min(.09,(now-last)/1000);
      last=now;
      try{render(time,angle,active)}catch{fallback();return}
      poster.hidden=true;canvas.hidden=false;
    }
    if(animate)frame=requestAnimationFrame(draw);
  }
  function redraw(){
    last=0;
    if(visible&&!document.hidden&&render&&!frame)frame=requestAnimationFrame(draw);
  }
  async function start(){
    if(!visible||document.hidden)return;
    if(load){redraw();return}
    toggle.hidden=false;showMotion();
    if(!animate)return;
    load=true;
    try{
      const {makeScene}=await import('./parallel-scene.js');
      if(!canvas.getContext('webgl2',{alpha:true,antialias:true})){fallback();return}
      const width=Math.min(1120,Math.max(600,Math.ceil(art.clientWidth*devicePixelRatio)));
      render=await makeScene(canvas,width);
      canvas.title=t('Drag to rotate. Select a robot to see its findings.','拖动旋转，选择机器人查看分析。','ঘোরাতে টানুন। বিশ্লেষণ দেখতে রোবট বেছে নিন।');
      redraw();
    }catch{fallback()}
  }
  function setMotion(value){
    animate=value;showMotion();start();
  }
  toggle.onclick=()=>setMotion(!animate);
  motion.addEventListener('change',()=>setMotion(!motion.matches));
  let beforeLoss;
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();beforeLoss=render;fallback();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(!beforeLoss)return;
    render=beforeLoss;beforeLoss=null;toggle.hidden=false;redraw();
  });
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)start();
  }).observe(art);
  document.addEventListener('visibilitychange',start);
  art.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,angle};
    art.setPointerCapture(e.pointerId);
  };
  art.onpointermove=e=>{
    if(!drag||!e.isPrimary||!render)return;
    angle=Math.min(.20,Math.max(-.20,drag.angle+(e.clientX-drag.x)/art.clientWidth*.7));
    redraw();
  };
  art.onpointercancel=()=>{drag=null};
  art.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7;
    drag=null;
    if(moved)return;
    const rect=art.getBoundingClientRect(),x=(e.clientX-rect.x)/rect.width,y=(e.clientY-rect.y)/rect.height;
    if(Math.abs(x-.5)<.17){angle=0;redraw();return}
    choose((y>.5?2:0)+(x>.5?1:0));
  };
  return {showReport,showCase,focusAgent};
}
