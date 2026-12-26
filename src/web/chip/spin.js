import {home,rotate,drag,matrix,halfHeight} from './rotation.js';
import {gpuRenderer,loadMesh} from './renderer.js';

export function attachSpin(art,chip,t){
  const root=chip.shadowRoot;
  const stage=root.querySelector('.stage');
  const lid=root.querySelector('.lid');
  const hint=document.createElement('span');
  const reset=document.createElement('button');
  hint.className='tm-turn-hint';
  hint.textContent=t('360° · Drag to rotate','360° · 拖动旋转','৩৬০° · ঘোরাতে টানুন');
  reset.type='button';
  reset.className='tm-turn-reset';
  reset.textContent=t('↺ Reset view','↺ 重置视角','↺ আগের ভিউ');
  hint.hidden=reset.hidden=true;
  art.append(hint,reset);
  const canvas=document.createElement('canvas');
  canvas.hidden=true;
  canvas.setAttribute('aria-hidden','true');
  root.append(canvas);
  let q=home,active=false,pointer=null,render,gl,mesh,dirty=true;
  let elapsed=0,last,raf=0,soft=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const running=()=>!chip.hasAttribute('paused')&&!document.hidden;
  function paint(now){
    raf=0;
    if(!active||!render||document.hidden)return;
    const loop=running();
    if(dirty||last===undefined||now-last>=(soft?65:32)){
      const height=chip.getBoundingClientRect().height;
      if(!height)return;
      const pixels=Math.min(soft?500:880,Math.round(height*Math.max(2,devicePixelRatio)));
      if(canvas.height!==pixels){
        canvas.width=Math.round(1.5*pixels);
        canvas.height=pixels;
      }
      // Sample the original CSS animation so a grab keeps the current separation.
      const lift=-offset(lid)/(height*.12);
      const floatY=-2*offset(stage)/height;
      const m=matrix(q);
      if(last!==undefined&&loop)elapsed+=Math.min(100,now-last)/1000;
      render(m,halfHeight(m),lift,floatY,elapsed);
      last=now;
      dirty=false;
      chip.toggleAttribute('rotated',true);
      canvas.hidden=false;
    }
    if(loop)raf=requestAnimationFrame(paint);
  }
  function offset(plane){
    const transform=getComputedStyle(plane).transform;
    return transform==='none'?0:new DOMMatrixReadOnly(transform).m42;
  }
  function redraw(){
    dirty=true;
    if(active&&render&&!raf)raf=requestAnimationFrame(paint);
  }
  function start(){
    active=true;
    hint.hidden=true;
    reset.hidden=false;
    redraw();
  }
  function stopDrag(){
    pointer=null;
    chip.removeAttribute('dragging');
  }
  function restore(){
    stopDrag();
    q=home;
    active=false;
    cancelAnimationFrame(raf);
    raf=0;
    canvas.hidden=true;
    chip.removeAttribute('rotated');
    hint.hidden=false;
    reset.hidden=true;
    last=undefined;
    chip.focus({preventScroll:true});
  }
  reset.onclick=restore;
  function enable(){
    chip.tabIndex=0;
    chip.setAttribute('role','group');
    chip.setAttribute('aria-label',t('Rotate TapeMind processor. Drag or use arrow keys. Q and E roll, Home resets.',
      '旋转 TapeMind 芯片。拖动或使用方向键，Q 和 E 翻转，Home 重置。',
      'টেপমাইন্ড চিপ ঘোরাতে টানুন অথবা তীরচিহ্নের কী ব্যবহার করুন। Q ও E দিয়ে পাক দিন। Home চাপলে আগের ভিউতে ফিরবে।'));
    chip.setAttribute('interactive','');
    hint.hidden=active;
    chip.onpointerdown=e=>{
      if(pointer||!e.isPrimary||e.button!==0)return;
      chip.setPointerCapture(e.pointerId);
      const rect=chip.getBoundingClientRect();
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,cx:rect.x+rect.width/2,cy:rect.y+rect.height/2,h:rect.height};
      chip.setAttribute('dragging','');
    };
    chip.onpointermove=e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      const {x,y,cx,cy,h}=pointer;
      const dx=e.clientX-x,dy=e.clientY-y;
      if(!dx&&!dy)return;
      q=drag(q,dx,dy,x-cx,y-cy,h);
      pointer.x=e.clientX;pointer.y=e.clientY;
      start();
    };
    chip.onlostpointercapture=chip.onpointercancel=chip.onpointerup=e=>{
      if(pointer?.id===e.pointerId)stopDrag();
    };
    chip.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const step=(e.shiftKey?5:15)*Math.PI/180;
      const axis={ArrowLeft:[0,-step,0],ArrowRight:[0,step,0],ArrowUp:[-step,0,0],ArrowDown:[step,0,0],
        q:[0,0,step],e:[0,0,-step]}[e.key.length===1?e.key.toLowerCase():e.key];
      if(e.key==='Home'||e.key==='Escape'){e.preventDefault();restore();return}
      if(!axis)return;
      e.preventDefault();
      q=rotate(q,...axis);start();
    };
  }
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    loadMesh('/src/web/chip/processor.bin').then(async data=>{
      mesh=data;
      gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
      if(gl)render=gpuRenderer(gl,mesh);
      else {
        soft=true;
        const {softwareRenderer}=await import('./software.js');
        render=softwareRenderer(canvas,mesh);
      }
      enable();
    }).catch(()=>{ /* Keep the original animated poster on asset failure. */ });
  });
  observer.observe(chip);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();render=null;canvas.hidden=true;chip.removeAttribute('rotated');
  });
  canvas.addEventListener('webglcontextrestored',()=>{render=gpuRenderer(gl,mesh);redraw()});
  new ResizeObserver(redraw).observe(chip);
  new MutationObserver(redraw).observe(chip,{attributes:true,attributeFilter:['paused','play']});
  document.addEventListener('visibilitychange',redraw);
  reduced.addEventListener('change',redraw);
}
