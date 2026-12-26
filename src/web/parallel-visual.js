// The trace comes from the same evaluated row as the comparison table.
// Motion marks high signals; pulse speed does not represent a hardware delay.
const html=(parent,tag,cls,text)=>{
  const node=document.createElement(tag);
  node.className=cls;
  if(text!==undefined)node.textContent=text;
  parent.append(node);
  return node;
};
function svg(parent,tag,attrs={},text){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  if(text!==undefined)node.textContent=text;
  parent.append(node);
  return node;
}
const nameOf=(id,base)=>id<2?String(id):id<base?String.fromCharCode(65+id-2):'G'+(id-base+1);

// Align equal-depth gates in columns. Put the last NAND on the right even
// when unrelated gates form a deeper chain, and hide only unused constants.
function layout({inputs,gates}){
  const base=2+inputs,used=new Set(gates.flat());
  const pins=Array.from({length:base},(_,i)=>i).filter(i=>i>=2||used.has(i));
  const columns=[pins],level=Array(base).fill(0);
  gates.forEach(([a,b],i)=>{
    let rank=Math.max(level[a],level[b])+1;
    if(i===gates.length-1)rank=Math.max(rank,columns.length);
    (columns[rank]??=[]).push(base+i);
    level.push(rank);
  });
  const pitch=columns.length<=3?126:101;
  const halfHeight=Math.max(92,...columns.map((ids,i)=>(ids.length-1)*(i===0&&ids.length===2?55:39)+40));
  const n=columns.length-1,width=n===1?392:266+(n-1)*pitch;
  const nodes=[];
  columns.forEach((ids,i)=>{
    const step=i===0&&ids.length===2?110:78;
    ids.forEach((id,j)=>nodes[id]={
      id,rank:i,x:i===0?39:n===1?196:132+(i-1)*pitch,
      y:halfHeight+step*(j-(ids.length-1)/2),
      label:nameOf(id,base),pair:gates[id-base]
    });
  });
  return {width,height:halfHeight*2,nodes,columns,base};
}

// Round elbows without overshooting the short segments between neighboring tracks.
function rounded(points){
  let d='M'+points[0].join(' ');
  for(let i=1;i<points.length-1;i++){
    const [x,y]=points[i],[a,b]=points[i-1],[c,e]=points[i+1];
    const r=Math.min(7,Math.hypot(x-a,y-b)/2,Math.hypot(x-c,y-e)/2);
    d+='L'+(x+Math.sign(a-x)*r)+' '+(y+Math.sign(b-y)*r)+'Q'+x+' '+y+' '+(x+Math.sign(c-x)*r)+' '+(y+Math.sign(e-y)*r);
  }
  return d+'L'+points.at(-1).join(' ');
}
function route(model,from,to,port){
  const x0=from.x+(from.pair?35:26),y0=from.y;
  const x1=to.x-29,y1=to.y+(port?9:-9);
  const lane=port?5:-5;
  if(to.rank===from.rank+1){
    const mid=(x0+x1)/2+lane;
    return rounded([[x0,y0],[mid,y0],[mid,y1],[x1,y1]]);
  }
  // Cross skipped levels outside the gates' bounding boxes.
  const above=y0+y1<=model.height;
  const ys=model.columns.slice(from.rank+1,to.rank).flat().map(id=>model.nodes[id].y);
  const y=above?Math.min(Math.min(...ys)-32,y0):Math.max(Math.max(...ys)+32,y0);
  const start=x0+16+lane,end=x1-18+lane;
  return rounded([[x0,y0],[start,y0],[start,y],[end,y],[end,y1],[x1,y1]]);
}
function panel(parent,model,side,scenario,t){
  const {width,height,nodes,base}=model;
  let bits,selection=null,inspected=null;
  const title=side?t('What if','假设情景','যদি এমন হয়'):t('Original','原始电路','মূল সার্কিট');
  const card=html(parent,'div','pv-card'+(side?' pv-alternative':''));
  const top=html(card,'div','pv-title');
  const icon=svg(top,'svg',{viewBox:'0 0 20 20',width:19,height:19,fill:'none',stroke:'currentColor','stroke-width':1.7,'aria-hidden':true});
  svg(icon,'path',{d:side?'M4 6v5q0 5 5 5h5M4 10h3q4 0 4-4V4h3':'M4 6v5q0 5 5 5h5'});
  for(const [cx,cy] of (side?[[4,4],[16,16],[16,4]]:[[4,4],[16,16]]))svg(icon,'circle',{cx,cy,r:2.1});
  html(top,'span','pv-heading',title);
  const badge=html(top,'span','pv-result');
  html(badge,'span','',t('OUT','输出','আউট'));
  const result=html(badge,'b','');
  const canvas=html(card,'div','pv-canvas');
  const diagram=svg(canvas,'svg',{viewBox:'0 0 '+width+' '+height,role:'group','aria-label':title,
    class:width<=468&&height<=236?'pv-compact':'',
    width:Math.round(width*.81),height:Math.round(height*.81)});
  const footer=html(card,'div','pv-inspector');
  svg(svg(footer,'svg',{viewBox:'0 0 20 20',width:16,height:16,'aria-hidden':true}),'path',
      {d:'M2 12h4l3-8 3 12 2-6h4',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linejoin':'round','stroke-linecap':'round'});
  const reading=html(footer,'span','pv-reading');
  const forced=side&&scenario?.type==='gate'?base+scenario.index:
    side&&['pin','flip'].includes(scenario?.type)?scenario.index+2:-1;
  const isForced=id=>id===forced||Boolean(side&&scenario?.type==='multi'&&id>=2&&id<base&&scenario.values[id-2]!==null);
  const describe=node=>{
    const {id,label,pair}=node;
    if(!pair){
      const action=!isForced(id)?'':scenario.type!=='flip'?t('Held','固定','স্থির'):t('Flipped','翻转','উল্টানো');
      return (action?action+' · ':'')+(id<2?t('Constant','常量','ধ্রুবক')+' '+label:label+' = '+bits[id]);
    }
    if(id===forced)return label+' · '+t('Forced output','强制输出','নির্ধারিত আউটপুট')+' = '+bits[id];
    return label+' · NAND('+pair.map(i=>nodes[i].label+': '+bits[i]).join(', ')+') = '+bits[id];
  };
  const wires=[],glyphs=new Map(),tracks=new Map();
  function wire(d,from,to){
    // Mask crossings from other sources without interrupting fan-out branches.
    if(!tracks.has(from))tracks.set(from,svg(diagram,'g'));
    const track=tracks.get(from);
    track.prepend(svg(track,'path',{d,class:'pv-mask'}));
    const g=svg(track,'g',{class:'pv-wire'});
    svg(g,'path',{d,class:'pv-line'});
    svg(g,'path',{d,class:'pv-pulse'});
    wires.push({g,from,to});
  }
  // Swap the two interchangeable NAND ports to minimize wire crossings.
  nodes.forEach(n=>n.pair?.slice().sort((a,b)=>nodes[a].y-nodes[b].y)
    .forEach((id,i)=>wire(route(model,nodes[id],n,i),id,n.id)));
  const output=nodes.at(-1);
  wire('M'+(output.x+35)+' '+output.y+'H'+(width-44),output.id,-1);
  const light=svg(diagram,'g',{transform:'translate('+(width-32)+' '+output.y+')',class:'pv-lamp'});
  svg(light,'circle',{r:20,class:'pv-halo'});
  svg(light,'circle',{r:13,class:'pv-bulb'});
  const lamp=svg(light,'text',{x:0,y:5});

  function show(id){
    inspected=id;
    reading.textContent=describe(nodes[id]||output);
    glyphs.forEach(({g},key)=>{
      g.classList.toggle('pv-selected',key===id);
      g.setAttribute('aria-pressed',String(key===selection));
    });
    for(const {g,from,to} of wires)g.classList.toggle('pv-linked',from===id||to===id);
  }
  nodes.forEach(n=>{
    const {x,y,id,pair,label}=n;
    const g=svg(diagram,'g',{transform:'translate('+x+' '+y+')',tabindex:0,role:'button','aria-pressed':false,
      class:'pv-node'+(isForced(id)?' pv-forced':'')});
    const body=pair?'M-29 -18H-1A18 18 0 0 1 -1 18H-29Z':'M-19 -16H19Q26 -16 26 -9V9Q26 16 19 16H-19Q-26 16 -26 9V-9Q-26 -16 -19 -16Z';
    svg(g,'path',{class:'pv-outline',d:body});
    svg(g,'path',{class:'pv-body',d:body});
    if(pair){
      svg(g,'line',{x1:27,y1:0,x2:35,y2:0,class:'pv-stem'});
      svg(g,'circle',{cx:22,cy:0,r:5,class:'pv-invert'});
    }
    svg(g,'text',{x:pair?-13:-11,y:5,class:label.length>2?'pv-long':'pv-label'},id<2?'C'+label:label);
    const bit=svg(g,'text',{x:pair?6:11,y:5,class:'pv-bit'});
    glyphs.set(id,{g,bit});
    const pick=()=>{
      selection=selection===id?null:id;
      show(selection);
    };
    g.addEventListener('pointerenter',()=>show(id));
    g.addEventListener('pointerleave',()=>show(selection));
    g.addEventListener('focus',()=>show(id));
    g.addEventListener('blur',()=>show(selection));
    g.addEventListener('click',pick);
    g.addEventListener('keydown',event=>{
      if(event.key===' '||event.key==='Enter'){event.preventDefault();pick()}
      if(event.key==='Escape'){selection=null;show(null)}
    });
  });
  canvas.scrollTop=(canvas.scrollHeight-canvas.clientHeight)/2;
  // Keep the same SVG throughout playback so scroll, focus, pulse phases
  // and the user's inspected signal survive even at the fastest speed.
  return signals=>{
    bits=signals;
    const out=bits.at(-1);
    result.textContent=lamp.textContent=out;
    badge.classList.toggle('pv-high',!!out);
    light.classList.toggle('pv-high',!!out);
    glyphs.forEach(({g,bit},id)=>{
      bit.textContent=bits[id];
      g.classList.toggle('pv-high',!!bits[id]);
      g.setAttribute('aria-label',describe(nodes[id]));
    });
    for(const {g,from} of wires)g.classList.toggle('pv-high',!!bits[from]);
    reading.textContent=describe(nodes[inspected]||output);
  };
}

const views=new WeakMap();
export function drawComparison(el,{design,altDesign,row,language='en',animate=true,scenario}){
  const t=(en,cn,bn)=>language.startsWith('zh')?cn:language==='bn'?bn:en;
  const second=scenario?.type==='compare'?(altDesign??scenario.design??design):design;
  const key=JSON.stringify([design,second,language,scenario?.type,scenario?.index,scenario?.values]);
  let state=views.get(el);
  el.classList.add('pv-comparison');
  el.classList.toggle('pv-animated',!!animate);
  if(state?.key!==key||!el.childElementCount){
    el.replaceChildren();
    state={key,left:panel(el,layout(design),0,scenario,t),right:panel(el,layout(second),1,scenario,t)};
    views.set(el,state);
  }
  state.left(row.signalsA);
  state.right(row.signalsB);
}
