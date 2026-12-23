// Orthographic projection of a layered NAND graph. The circuit model is the
// builder's validated input, never reconstructed from the displayed traces.
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

export function boardModel(d,values,names,levels){
  const base=d.inputs+2, layers=[], nodes=[], wires=[];
  const used=new Set(d.gates.flat());
  levels.forEach((level,id)=>{
    if(id<2&&!used.has(id))return;
    (layers[level]??=[]).push(id);
  });
  // Keep the output in its own column even if unrelated gates go deeper.
  layers.push([values.length]);
  const height=Math.max(...layers.map(row=>row.length))*120+40;
  const width=(layers.length-1)*164+132;
  layers.forEach((row,level)=>row.forEach((id,i)=>{
    const node={id,x:66+level*164,y:height/2+120*(i-(row.length-1)/2),
      level,label:names[id]??'OUT',value:values[Math.min(id,values.length-1)],
      type:id<base?'pin':id===values.length?'out':'gate'};
    nodes[id]=node;
  }));
  function connect(src,to,pin){
    const a=nodes[src],b=nodes[to];
    const y=b.y+(b.type==='out'?0:pin?17:-17);
    const x1=a.x+65+(src%4)*6,x2=b.x-69-pin*9;
    const points=[[a.x,a.y],[x1,a.y]];
    if(b.level-a.level>1){
      const lane=10+(src%5)*4;
      points.push([x1,lane],[x2,lane]);
    }
    points.push([x2,y],[b.x,y]);
    wires.push({src,to,pin,points,value:values[src]});
  }
  d.gates.forEach(([a,b],j)=>{connect(a,base+j,0);connect(b,base+j,1)});
  connect(values.length-1,values.length,0);
  return {nodes:nodes.filter(Boolean),wires,width,height,base};
}

// The editable board uses the same coordinates as the flat diagram.
// The compact model above stays independent for the read-only previews.
export function editorBoard(d,values,names,levels,pos){
  const model=boardModel(d,values,names,levels);
  const pins=model.nodes.filter(n=>n.type==='pin');
  const middle=Math.max(180,d.inputs*31);
  pins.forEach((pin,i)=>{
    pin.x=58;
    pin.y=middle+(i-(pins.length-1)/2)*Math.min(216,2*(middle-40)/Math.max(1,pins.length-1));
  });
  model.width=Math.max(pos.at(-1)[0]+284,...pos.map(([x])=>x+156));
  model.height=Math.max(2*middle,...pos.map(([,y])=>y+116));
  const points=new Map(model.nodes.map(n=>[n.id,n]));
  for(const node of model.nodes){
    if(node.type==='pin')continue;
    const out=node.type==='out';
    const [x,y]=out?pos.at(-1):pos[node.id-model.base];
    node.x=x+(out?217:54);
    node.y=y+36;
  }
  for(const wire of model.wires){
    const a=points.get(wire.src),b=points.get(wire.to);
    const x=a.x+(a.type==='gate'?60:42);
    const end=b.x-(b.type==='out'?32:60);
    const y=b.y+(b.type==='out'?0:wire.pin?20:-20);
    const mid=x+(end-x)*.5;
    wire.points=[[x,a.y],[mid,a.y],[mid,y],[end,y]];
    if(b.level-a.level>1){
      const lane=a.y<middle?20+a.id%4*6:model.height-20-a.id%4*6;
      wire.points=[[x,a.y],[x+16,a.y],[x+16,lane],[end-18,lane],[end-18,y],[end,y]];
    }
  }
  return model;
}

// Track two contacts without treating a pinch as a gate edit.
export function pinchZoom(surface,start,update){
  const touches=new Map();
  let pinch;
  function measure(){
    const [a,b]=[...touches.values()];
    return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  surface.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    surface.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2){
      const center=measure();
      pinch={...center,initial:start(center)};
    }
    if(pinch)e.stopImmediatePropagation();
  },true);
  surface.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!pinch)return;
    e.stopImmediatePropagation();
    if(touches.size===2){
      const {distance,x,y}=measure();
      update(pinch.initial,distance/pinch.distance,x-pinch.x,y-pinch.y);
    }
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    surface.addEventListener(name,e=>{
      if(!touches.delete(e.pointerId)||!pinch)return;
      e.stopImmediatePropagation();
      if(!touches.size)pinch=null;
    },true);
  }
}

export function projectBoard(model,width,height,{yaw,tilt,zoom,panX,panY}){
  const c=Math.cos(yaw),s=Math.sin(yaw),pitch=Math.cos(tilt),rise=Math.sin(tilt);
  const w=Math.abs(c)*model.width+Math.abs(s)*model.height;
  const h=(Math.abs(s)*model.width+Math.abs(c)*model.height)*pitch+44;
  const scale=Math.min((width-20)/w,(height-20)/h)*zoom;
  function project(x,y,z=0){
    x-=model.width/2;y-=model.height/2;
    return [width/2+panX+scale*(c*x-s*y),height/2+panY+scale*((s*x+c*y)*pitch-z*rise)];
  }
  function delta(dx,dy){
    const u=dx/scale,v=dy/(scale*pitch);
    return [u*c+v*s,v*c-u*s];
  }
  return {scale,project,delta};
}

function paint(ctx,model,camera,selected,phase,source,preview){
  const canvas=ctx.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return [];
  const ratio=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const {scale:q,project:p}=projectBoard(model,w,h,camera);
  const hits=[];
  function polygon(vertices,fill,stroke,line=1){
    ctx.beginPath();
    for(const [x,y] of vertices)ctx.lineTo(x,y);
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}
  }
  function slab(x,y,z,width,height,thickness,face,edge,outline){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const rect=alt=>corners.map(([dx,dy])=>p(x+dx*width/2,y+dy*height/2,alt));
    const top=rect(z),bottom=rect(z-thickness);
    for(let i=0;i<4;i++){
      const next=(i+1)%4;
      polygon([top[i],top[next],bottom[next],bottom[i]],edge);
    }
    polygon(top,face,outline,Math.max(.6,q));
  }
  function dot([x,y],r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  const surface=ctx.createLinearGradient(0,0,w,h);
  surface.addColorStop(0,'#20554a');surface.addColorStop(.55,'#0b332e');surface.addColorStop(1,'#07221f');
  slab(model.width/2,model.height/2,0,model.width,model.height,14,surface,'#051b18','#4b8f7f');
  if(q>.45){
    for(let x=32;x<model.width-22;x+=24)for(let y=32;y<model.height-22;y+=24)
      dot(p(x,y),q,'#89e6c938');
    const [lx,ly]=p(40,model.height-17);
    ctx.save();
    ctx.translate(lx,ly);
    ctx.rotate(Math.atan2(Math.sin(camera.yaw)*Math.cos(camera.tilt),Math.cos(camera.yaw)));
    ctx.fillStyle='#9ae0c8';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.font='bold '+q*10+'px monospace';
    ctx.fillText('TAPEMIND   /   NAND',0,0);
    ctx.restore();
  }
  for(const x of [16,model.width-16])for(const y of [16,model.height-16]){
    dot(p(x,y),6*q,'#c2a671');dot(p(x,y),3*q,'#111e25');
  }
  // Small board perforations and recessed terminal collars provide scale.
  if(q>.55){
    for(let i=36;i<model.width-26;i+=26){
      for(const j of [model.height-16]){
        if(i<184)continue;
        dot(p(i,j),2*q,'#58717b');dot(p(i,j),q,'#14272f');
      }
    }
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  const high='#67f3cd';
  for(const wire of model.wires){
    const pts=wire.points.map(([x,y])=>p(x,y,1));
    polygon(pts,null,'#071a21',Math.max(2,7*q));
    if(wire.value){ctx.shadowColor='#20ffb9';ctx.shadowBlur=8}
    polygon(pts,null,wire.value?high:'#649f95',Math.max(1,4*q));
    ctx.shadowBlur=0;
    if(wire.value&&phase<1){
      ctx.setLineDash([10*q,42*q]);ctx.lineDashOffset=-phase*104*q;
      polygon(pts,null,'#fff',Math.max(1,2*q));ctx.setLineDash([]);
    }
  }
  function socket(x,y,id,pin){
    const [cx,cy]=p(x,y,5);
    const input=pin!==undefined;
    const lit=source!=null && (input?source<id:source===id);
    const r=Math.max(3,8*q);
    if(lit){ctx.shadowColor='#ffcf68';ctx.shadowBlur=12}
    dot([cx,cy],r+1,'#041411');
    dot([cx,cy],r,lit?'#ffdc78':'#e8c28e');
    ctx.shadowBlur=0;
    dot([cx,cy],r*.62,lit?'#fff4b0':'#192321');
    hits.push({type:input?'dst':'src',x:cx,y:cy,id,pin,r:Math.max(11,r+4)});
  }
  // Draw rear packages first. Labels face the viewer throughout rotation.
  const ordered=model.nodes.slice().sort((a,b)=>p(a.x,a.y)[1]-p(b.x,b.y)[1]);
  for(const {x,y,type,label,id,value} of ordered){
    const gate=type==='gate',out=type==='out',active=gate&&id===selected+model.base;
    const color=value?high:'#bbd0da';
    if(gate){
      for(const side of [-1,1])for(const offset of [-28,-10,10,28])
        slab(x+offset,y+side*39,5,9,14,5,'#ebc88d','#7e5b30');
      for(const [dx,dy] of [[-51,-20],[-51,20],[51,0]])
        slab(x+dx,y+dy,6,21,9,6,'#ffe1a0','#866436');
    }
    if(gate){
      socket(x-60,y-20,id,0);socket(x-60,y+20,id,1);
    }
    if(!out)socket(x+(gate?60:42),y,id);
    const size=gate?92:65,alt=gate?24:12;
    slab(x,y,alt-2,size,gate?72:56,alt-2,'#384c57','#060f16','#647d86');
    const cap=ctx.createLinearGradient(...p(x-32,y-27,alt),...p(x+32,y+27,alt));
    cap.addColorStop(0,active?'#227f76':'#283e4b');
    cap.addColorStop(1,active?'#103936':'#0a141c');
    slab(x,y,alt,size-5,gate?67:51,3,cap,'#273b46',active?high:'#88a6af');
    const [cx,cy]=p(x,y,alt);
    if(cx<-130*q||cx>w+130*q||cy<-130*q||cy>h+130*q)continue;
    hits.push({x:cx,y:cy,id,type,r:Math.max(13,Math.min(64,q*size*.44))});
    ctx.textAlign='center';ctx.textBaseline='middle';
    const compact=q<.72;
    ctx.font='bold '+clamp(q*15,9,21)+'px system-ui';
    ctx.fillStyle='#f8fafa';
    if(q>.25)ctx.fillText(gate&&!compact?'NAND':label,cx,compact?cy-4:cy-9*q);
    ctx.fillStyle=color;
    if(gate&&!compact){
      ctx.font='600 '+clamp(q*12,9,19)+'px monospace';
      ctx.fillStyle='#c6d7dd';ctx.fillText(label,cx-15*q,cy+10*q);
    }
    ctx.fillStyle=color;
    if(q>.25)ctx.fillText(String(value),cx+(gate&&!compact?21:6)*q,compact?cy+5:cy+10*q);
    if(value){ctx.shadowBlur=9;ctx.shadowColor=high}
    dot(q>.25?[cx+(gate&&!compact?7:-9)*q,compact?cy+5:cy+10*q]:[cx,cy],Math.max(2,4*q),color);ctx.shadowBlur=0;
    if(out&&value&&!compact)dot([cx-9*q,cy+10*q],2*q,'#fff');
  }
  if(preview){
    const from=hits.find(h=>h.type==='src'&&h.id===source);
    if(from){
      ctx.setLineDash([6,5]);
      polygon([[from.x,from.y],[preview.x,preview.y]],null,'#ffdc78',3);
      ctx.setLineDash([]);
    }
  }
  return hits;
}

export function mountBoard(root,edit,t){
  const find=id=>root.querySelector('#b-'+id);
  const canvas=find('board'),ctx=canvas.getContext('2d');
  const plane=find('graph').parentElement;
  let model,positions,args,selected,initialSelection,source,preview,hits=[],drag=null,frame;
  const defaults=()=>({yaw:-.23,tilt:.58,zoom:1,panX:0,panY:0});
  let camera=defaults();
  function redraw(animate=false){
    cancelAnimationFrame(frame);
    if(!ctx||!model||canvas.hidden||!canvas.clientWidth)return;
    const start=performance.now(),motion=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    function render(){
      const phase=motion?(performance.now()-start)/750:1;
      hits=paint(ctx,drag?.model??model,camera,selected,phase,source,preview);
      if(phase<1)frame=requestAnimationFrame(render);
    }
    render();
  }
  function view(spatial){
    drag=null;source=null;preview=null;edit.cancel();
    canvas.hidden=find('camera').hidden=!spatial;
    plane.hidden=spatial;
    find('scale').hidden=spatial;
    find('spatial').setAttribute('aria-pressed',String(spatial));
    find('flat').setAttribute('aria-pressed',String(!spatial));
    find('guidance').textContent=spatial?
      t('Drag chips to move, drag the board to rotate. Tap or drag between gold pins. Pinch to zoom.','拖动芯片移动，拖动底板旋转。点按或拖动金色引脚接线。','চিপ টেনে সরান, বোর্ড টেনে ঘোরান। সোনালি পিন ছুঁয়ে বা টেনে সংযোগ দিন।'):
      t('Drag gates to move. Tap inputs to toggle. Connect pins by tap or drag. Pinch to zoom.','拖动门，点按输入切换，点按或拖动引脚接线。','গেট টেনে সরান। ইনপুট ছুঁয়ে বদলান। পিন ছুঁয়ে বা টেনে সংযোগ দিন।');
    redraw();
  }
  find('flat').onclick=()=>view(false);
  find('spatial').disabled=!ctx;
  find('spatial').onclick=()=>view(true);
  const pan=find('pan');
  pan.onclick=()=>pan.setAttribute('aria-pressed',String(pan.getAttribute('aria-pressed')!=='true'));
  function change(action){
    if(action==='fit'){camera=defaults();pan.setAttribute('aria-pressed','false')}
    if(action==='left'||action==='right')camera.yaw+=action==='left'?-.22:.22;
    if(action==='in'||action==='out')camera.zoom=clamp(camera.zoom*(action==='in'?1.4:1/1.4),.6,48);
    redraw();
  }
  for(const action of ['fit','left','right','in','out'])find(action==='out'?'zoomout':action).onclick=()=>change(action);
  canvas.onkeydown=e=>{
    const action=({ArrowLeft:'left',ArrowRight:'right','+':'in','=':'in','-':'out',Home:'fit'})[e.key];
    if(action){e.preventDefault();change(action)}
  };
  function locate(e){
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    let best=null,distance=Infinity;
    for(const hit of hits){
      const d=Math.hypot(hit.x-x,hit.y-y);
      if(d<=hit.r && d<=distance){best=hit;distance=d}
    }
    return {x,y,hit:best};
  }
  function cancel(){
    selected=initialSelection;drag=null;source=null;preview=null;
    redraw();
  }
  function zoomAt(value,x,y){
    const old=camera.zoom;
    camera.zoom=clamp(value,.6,48);
    const ratio=camera.zoom/old;
    camera.panX+=(x-canvas.clientWidth/2-camera.panX)*(1-ratio);
    camera.panY+=(y-canvas.clientHeight/2-camera.panY)*(1-ratio);
    redraw();
  }
  pinchZoom(canvas,center=>{
    cancel();
    const rect=canvas.getBoundingClientRect();
    return {camera:{...camera},x:center.x-rect.left,y:center.y-rect.top};
  },(start,ratio,dx,dy)=>{
    camera={...start.camera,panX:start.camera.panX+dx,panY:start.camera.panY+dy};
    zoomAt(camera.zoom*ratio,start.x+dx,start.y+dy);
  });
  canvas.onwheel=e=>{
    if(drag)return;
    e.preventDefault();
    const {x,y}=locate(e);
    zoomAt(camera.zoom*Math.exp(-e.deltaY*.0015),x,y);
  };
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    const {x,y,hit}=locate(e);
    const move=e.shiftKey||pan.getAttribute('aria-pressed')==='true';
    const type=move?'pan':hit?.type;
    if(type==='src'||type==='dst')edit.stop();
    if(type==='src')source=hit.id;
    else if(type!=='dst')source=null;
    drag={pointer:e.pointerId,x,y,hit,type,start:{...camera}};
    if(type==='gate'){
      edit.stop();
      selected=hit.id-model.base;
      drag.origin=positions[selected];
      drag.delta=projectBoard(model,canvas.clientWidth,canvas.clientHeight,camera).delta;
    }
    redraw();
  };
  canvas.onpointermove=e=>{
    const {x,y,hit}=locate(e);
    if(!drag){
      canvas.style.cursor=hit?.type==='gate'?'move':hit?.type==='pin'?'pointer':hit?'crosshair':'grab';
      return;
    }
    if(e.pointerId!==drag.pointer)return;
    const dx=x-drag.x,dy=y-drag.y;
    if(Math.hypot(dx,dy)<4&&!drag.moved)return;
    drag.moved=true;
    if(drag.type==='gate'){
      const [a,b]=drag.delta(dx,dy);
      const pos=positions.slice();
      pos[selected]=drag.pos=edit.position(drag.origin[0]+a,drag.origin[1]+b);
      drag.model=editorBoard(...args,pos);
      // Keep the projection fixed while the gate is under the finger.
      drag.model.width=model.width;drag.model.height=model.height;
    }else if(drag.type==='src')preview={x,y};
    else if(drag.type==='pan'){camera.panX=drag.start.panX+dx;camera.panY=drag.start.panY+dy}
    else if(!drag.type){camera.yaw=drag.start.yaw+dx*.009;camera.tilt=clamp(drag.start.tilt+dy*.007,0,1)}
    redraw();
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.pointer)return;
    const {pos,type,hit,moved}=drag;
    const dest=locate(e).hit;
    drag=null;preview=null;
    if(type==='gate'){
      if(pos)edit.move(selected,pos);
      else edit.select(selected);
    }else if(type==='pin'&&!moved&&hit.id>=2)edit.toggle(hit.id-2);
    else if(source!=null && dest?.type==='dst'){
      const from=source;source=null;
      edit.rewire(dest.id-model.base,dest.pin,from);
    }else if(type==='src'&&moved)source=null;
    redraw();
  };
  canvas.onlostpointercapture=e=>{
    if(drag?.pointer===e.pointerId)cancel();
  };
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>redraw()).observe(canvas);
  else window.addEventListener('resize',()=>redraw());
  view(false);
  return (d,values,names,levels,gate,pos)=>{
    drag=null;source=null;preview=null;
    positions=pos;args=[d,values,names,levels];
    initialSelection=selected=gate;
    const previous=model;
    model=editorBoard(...args,pos);
    if(previous&&previous.nodes.length!==model.nodes.length)camera=defaults();
    const [a,b]=d.gates[gate];
    find('reading').textContent='G'+(gate+1)+' = NAND('+names[a]+': '+values[a]+', '+names[b]+': '+values[b]+') → '+values[model.base+gate]+' · OUT '+values.at(-1);
    redraw(true);
  };
}
