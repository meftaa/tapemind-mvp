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

export function projectBoard(model,width,height,{yaw,tilt,zoom,panX,panY}){
  const c=Math.cos(yaw),s=Math.sin(yaw),pitch=Math.cos(tilt),rise=Math.sin(tilt);
  const w=Math.abs(c)*model.width+Math.abs(s)*model.height;
  const h=(Math.abs(s)*model.width+Math.abs(c)*model.height)*pitch+44;
  const scale=Math.min((width-20)/w,(height-20)/h)*zoom;
  function project(x,y,z=0){
    x-=model.width/2;y-=model.height/2;
    return [width/2+panX+scale*(c*x-s*y),height/2+panY+scale*((s*x+c*y)*pitch-z*rise)];
  }
  return {scale,project};
}

function paint(ctx,model,camera,selected,phase){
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
  surface.addColorStop(0,'#365861');surface.addColorStop(.55,'#19353b');surface.addColorStop(1,'#11242c');
  slab(model.width/2,model.height/2,0,model.width,model.height,10,surface,'#0a141d','#42636a');
  for(const x of [16,model.width-16])for(const y of [16,model.height-16]){
    dot(p(x,y),6*q,'#c2a671');dot(p(x,y),3*q,'#111e25');
  }
  // Small board perforations and recessed terminal collars provide scale.
  if(q>.55){
    for(let i=36;i<model.width-26;i+=26){
      for(const j of [32,model.height-16]){
        dot(p(i,j),2*q,'#58717b');dot(p(i,j),q,'#14272f');
      }
    }
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  const high='#67f3cd';
  for(const wire of model.wires){
    const pts=wire.points.map(([x,y])=>p(x,y,1));
    polygon(pts,null,'#071a21',Math.max(2,7*q));
    polygon(pts,null,wire.value?high:'#77959f',Math.max(1,3.2*q));
    if(wire.value&&phase<1){
      ctx.setLineDash([10*q,42*q]);ctx.lineDashOffset=-phase*104*q;
      polygon(pts,null,'#fff',Math.max(1,2*q));ctx.setLineDash([]);
    }
  }
  // Draw rear packages first. Labels face the viewer throughout rotation.
  const ordered=model.nodes.slice().sort((a,b)=>p(a.x,a.y)[1]-p(b.x,b.y)[1]);
  for(const {x,y,type,label,id,value} of ordered){
    const gate=type==='gate',out=type==='out',active=gate&&id===selected+model.base;
    const color=value?high:'#bbd0da';
    if(gate){
      for(const [dx,dy] of [[-48,-17],[-48,17],[48,0]])
        slab(x+dx,y+dy,6,19,8,6,'#ffe1a0','#866436');
    }
    const size=gate?92:65,alt=gate?21:12;
    slab(x,y,alt-2,size,gate?72:56,alt-2,'#384c57','#060f16','#647d86');
    const cap=ctx.createLinearGradient(...p(x-32,y-27,alt),...p(x+32,y+27,alt));
    cap.addColorStop(0,active?'#227f76':'#283e4b');
    cap.addColorStop(1,active?'#103936':'#0a141c');
    slab(x,y,alt,size-5,gate?67:51,3,cap,'#273b46',active?high:'#88a6af');
    const [cx,cy]=p(x,y,alt);
    if(cx<-130*q||cx>w+130*q||cy<-130*q||cy>h+130*q)continue;
    hits.push({x:cx,y:cy,id,type,r:Math.max(13,Math.min(64,q*size*.44))});
    ctx.textAlign='center';ctx.textBaseline='middle';
    const compact=q<.53;
    ctx.font='bold '+clamp(q*15,9,21)+'px system-ui';
    ctx.fillStyle='#f8fafa';
    if(q>.32)ctx.fillText(label,cx,compact?cy-4.5:cy-9*q);
    ctx.fillStyle=color;
    if(q>.32)ctx.fillText(String(value),cx+6*q,compact?cy+5:cy+10*q);
    if(value){ctx.shadowBlur=9;ctx.shadowColor=high}
    dot(q>.32?[cx-9*q,compact?cy+5:cy+10*q]:[cx,cy],Math.max(2,4*q),color);ctx.shadowBlur=0;
    if(out&&value&&!compact)dot([cx-9*q,cy+10*q],2*q,'#fff');
  }
  return hits;
}

export function mountBoard(root,select,t){
  const find=id=>root.querySelector('#b-'+id);
  const canvas=find('board'),ctx=canvas.getContext('2d');
  const plane=find('graph').parentElement;
  let model,selected,hits=[],drag=null,frame;
  const defaults=()=>({yaw:-.17,tilt:.61,zoom:1,panX:0,panY:0});
  let camera=defaults();
  function redraw(animate=false){
    cancelAnimationFrame(frame);
    if(!ctx||!model||canvas.hidden||!canvas.clientWidth)return;
    const start=performance.now(),motion=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    function render(){
      const phase=motion?(performance.now()-start)/750:1;
      hits=paint(ctx,model,camera,selected,phase);
      if(phase<1)frame=requestAnimationFrame(render);
    }
    render();
  }
  function view(spatial){
    canvas.hidden=find('camera').hidden=!spatial;
    plane.hidden=spatial;
    find('spatial').setAttribute('aria-pressed',String(spatial));
    find('flat').setAttribute('aria-pressed',String(!spatial));
    find('guidance').textContent=spatial?
      t('Drag to rotate. Select a chip to inspect its inputs. Use 2D to move and wire gates.','拖动旋转。选择芯片检查输入。在二维视图中移动和连接门。'):
      t('Drag gates or connect a right pin to a later left pin. You can also use the selectors.','拖动门或将右侧引脚连接到后续门的左侧引脚，也可使用选择器。');
    redraw();
  }
  find('flat').onclick=()=>view(false);
  find('spatial').disabled=!ctx;
  find('spatial').onclick=()=>view(true);
  const pan=find('pan');
  pan.onclick=()=>pan.setAttribute('aria-pressed',String(pan.getAttribute('aria-pressed')!=='true'));
  function change(action){
    if(action==='fit')camera=defaults();
    if(action==='left'||action==='right')camera.yaw+=action==='left'?-.22:.22;
    if(action==='in'||action==='out')camera.zoom=clamp(camera.zoom*(action==='in'?1.4:1/1.4),.6,48);
    redraw();
  }
  for(const action of ['fit','left','right','in','out'])find(action==='out'?'zoomout':action).onclick=()=>change(action);
  canvas.onkeydown=e=>{
    const action=({ArrowLeft:'left',ArrowRight:'right','+':'in','=':'in','-':'out',Home:'fit'})[e.key];
    if(action){e.preventDefault();change(action)}
  };
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,start:{...camera},pan:e.shiftKey||pan.getAttribute('aria-pressed')==='true'};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.pointer)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<4&&!drag.moved)return;
    drag.moved=true;
    if(drag.pan){camera.panX=drag.start.panX+dx;camera.panY=drag.start.panY+dy}
    else{camera.yaw=drag.start.yaw+dx*.009;camera.tilt=clamp(drag.start.tilt+dy*.007,0,1)}
    redraw();
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.pointer)return;
    if(!drag.moved){
      const rect=canvas.getBoundingClientRect();
      const hit=hits.findLast(a=>Math.hypot(e.clientX-rect.left-a.x,e.clientY-rect.top-a.y)<a.r);
      if(hit?.type==='gate')select(hit.id-model.base);
      if(hit?.type==='pin'&&hit.id>=2)find('bits').children[hit.id-2].click();
    }
    drag=null;
  };
  canvas.onlostpointercapture=()=>{drag=null};
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>redraw()).observe(canvas);
  else window.addEventListener('resize',()=>redraw());
  view(!!ctx);
  return (d,values,names,levels,gate)=>{
    selected=gate;
    const previous=model;
    model=boardModel(d,values,names,levels);
    if(previous&&(previous.width!==model.width||previous.height!==model.height))camera=defaults();
    const [a,b]=d.gates[gate];
    find('reading').textContent='G'+(gate+1)+' = NAND('+names[a]+': '+values[a]+', '+names[b]+': '+values[b]+') → '+values[model.base+gate]+' · OUT '+values.at(-1);
    redraw(true);
  };
}
