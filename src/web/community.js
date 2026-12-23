// Shared, free, structured design exchange. Only the two explicit publish actions write.
export function mount(root,zh){
  const tr=(a,b)=>zh?b:a;
  const tasks={
    invert:tr('NOT · 1 input','非 · 1 输入'),
    and:tr('AND · 2 inputs','与 · 2 输入'),
    or:tr('OR · 2 inputs','或 · 2 输入'),
    xor:tr('XOR · 2 inputs','异或 · 2 输入'),
    majority:tr('Majority · 3 inputs','多数表决 · 3 输入'),
    within:tr('Amount ≤ limit · 4 + 4 bits, LSB first','金额 ≤ 上限 · 4 + 4 位，低位在前'),
    other:tr('Custom logic','自定义逻辑')
  };
  const make=(parent,tag,text,cls)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    parent.append(node);
    return node;
  };
  const button=(parent,title,action,cls)=>{
    const el=make(parent,'button',title,cls);
    el.type='button';el.onclick=action;return el;
  };
  const field=(parent,title,options)=>{
    const label=make(parent,'label',title), select=make(label,'select');
    for(const [value,text] of options)select.add(new Option(text,value));
    return select;
  };
  root.classList.add('tm-exchange');
  make(root,'small',tr('COMMUNITY / FREE','社区 / 免费'));
  make(root,'h1',tr('Circuit marketplace','电路市场'));
  make(root,'p',tr('Share NAND designs and post missions. A design meets a mission when every output matches and its gate count is within budget.','共享与非门设计并发布任务。所有输出均匹配且门数在预算以内，即满足任务要求。'));
  const actions=make(root,'div',null,'exchange-actions');
  const market=button(actions,tr('Free designs','免费设计'),()=>switchTab(false));
  const board=button(actions,tr('Mission board','任务板'),()=>switchTab(true));
  const refresh=button(actions,tr('Refresh','刷新'),()=>read());
  const status=make(root,'p',null,'exchange-status');status.setAttribute('role','status');
  const offer=make(root,'article');
  make(offer,'h2',tr('Share from Builder','分享编辑器中的设计'));
  const selected=make(offer,'p');
  const permission=make(offer,'label');
  const check=make(permission,'input');check.type='checkbox';
  permission.append(tr('I have permission to publish these gates for free public reuse. Posts are permanent.','我有权公开发布此电路供免费复用。帖子将永久保留。'));
  const publish=button(offer,tr('Publish design','发布设计'),()=>publishEntry({kind:'design',share:true,design}), 'primary');
  const challenge=make(root,'article');
  make(challenge,'h2',tr('Request a design','征集设计'));
  const fields=make(challenge,'div',null,'exchange-fields');
  const task=field(fields,tr('Target logic','目标逻辑'),Object.entries(tasks).filter(([k])=>k!=='other'));
  const budget=field(fields,tr('Maximum NAND gates','与非门数量上限'),[1,2,3,4,6,8,12,16,20,24,32,48,64].map(n=>[n,n]));
  budget.value='4';
  make(challenge,'p',tr('Missions are public. Publish a design from Builder to answer every matching mission. A tight budget may have no solution.','任务公开可见。发布编辑器中的设计即可回应所有匹配的任务。预算过小可能无解。'));
  const post=button(challenge,tr('Post public mission','公开发布任务'),()=>publishEntry({kind:'mission',task:task.value,limit:+budget.value}),'primary');
  const filter=field(root,tr('Filter by logic','按逻辑筛选'),[['all',tr('All logic','全部逻辑')],...Object.entries(tasks)]);
  const cards=make(root,'div',null,'exchange-cards');
  make(root,'p','LOCAL ONLY — NOT TAPED OUT','exchange-note');
  let localOnly=false,items=[],design=null,busy=false,missions=false,ready=false;
  function controls(){
    publish.disabled=localOnly||busy||!ready||!check.checked||!design;
    post.disabled=localOnly||busy||!ready;refresh.disabled=busy;
    for(const el of cards.querySelectorAll('button'))el.disabled=busy;
  }
  function selectDesign(value){
    check.checked=false;
    design=value?.gates?.length?{inputs:value.inputs,gates:value.gates.map(pair=>[...pair])}:null;
    selected.textContent=design?design.inputs+tr(' inputs · ',' 输入 · ')+design.gates.length+' NAND':tr('Build a connected design first.','请先在编辑器中连接电路。');
    controls();
  }
  window.addEventListener('tm-design',e=>selectDesign(e.detail));
  check.onchange=controls;
  async function request(path='',data){
    const options={signal:AbortSignal.timeout(16000),cache:'no-store',credentials:'omit'};
    if(data)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const response=await fetch('/api/community'+path,options);
    if(!response.ok)throw new Error(String(response.status));
    return response.json();
  }
  async function fork(id){
    if(busy)return;
    if(!confirm(tr('Replace the current Builder canvas with this design?','用此设计替换编辑器当前画布？')))return;
    busy=true;controls();
    try{
      const entry=await request('?id='+encodeURIComponent(id));
      if(entry.id!==id)throw Error();
      const bytes=new TextEncoder().encode(JSON.stringify({inputs:entry.design.inputs,gates:entry.design.gates}));
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      if([...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')!==id)throw Error();
      window.dispatchEvent(new CustomEvent('tm-load',{detail:entry.design}));
      status.textContent=tr('Design loaded.','已载入设计。');
    }catch{status.textContent=tr('Could not verify this listing.','无法核对此设计。')}
    finally{busy=false;controls()}
  }
  function draw(){
    cards.replaceChildren();
    if(!ready)return;
    const designs=items.filter(d=>d.kind==='design').sort((a,b)=>a.count-b.count||a.depth-b.depth);
    const results=(missions?items.filter(d=>d.kind==='mission'):designs).filter(d=>filter.value==='all'||filter.value===d.task);
    if(!results.length)make(cards,'p',tr('No matching posts yet.','暂无匹配的帖子。'));
    for(const item of results){
      const card=make(cards,'article');
      make(card,'h2',tasks[item.task]);
      if(missions){
        const matches=designs.filter(d=>d.task===item.task&&d.count<=item.limit);
        make(card,'p','≤ '+item.limit+' NAND · '+(matches.length?matches.length+tr(' matches',' 个匹配'):tr('Open','待解决')));
        if(matches.length)button(card,tr('Fork smallest match','复制门数最少的方案'),()=>fork(matches[0].id));
      }else{
        make(card,'p',item.inputs+tr(' inputs · ',' 输入 · ')+item.count+' NAND · '+tr('Depth ','深度 ')+item.depth);
        make(card,'p',2**item.inputs+tr(' input cases evaluated',' 组输入已求值'));
        make(card,'code',item.id.slice(0,16));
        button(card,tr('Fork in Builder','在编辑器中复制'),()=>fork(item.id));
      }
    }
    controls();
  }
  function switchTab(value){
    missions=value;offer.hidden=localOnly||missions;challenge.hidden=localOnly||!missions;
    market.setAttribute('aria-pressed',!value);board.setAttribute('aria-pressed',value);
    filter.value='all';draw();
  }
  async function read(data){
    if(busy)return;
    busy=true;controls();
    status.textContent=tr('Checking shared board…','正在读取共享列表…');
    try{
      const {items:rows,localOnly:sample}=await request();
      if(!Array.isArray(rows))throw Error();
      ready=true;items=rows;localOnly=sample===true;
      offer.hidden=localOnly||missions;
      challenge.hidden=localOnly||!missions;
      if(localOnly){
        status.textContent=tr('Local samples only. Open a design in Builder to try it. Publishing is disabled.','仅供本地试用。在构建器中打开设计。发布已禁用。');
        return;
      }
      status.textContent=data||(tr('Updated ','更新时间 ')+new Date().toLocaleTimeString());
    }catch{
      ready=false;status.textContent=tr('Shared board unavailable. Refresh to check again.','共享列表不可用。请刷新重试。');
    }finally{busy=false;draw();controls()}
  }
  async function publishEntry(data){
    if(localOnly||busy||!ready||(data.kind==='design'&&!check.checked))return;
    busy=true;controls();check.checked=false;
    status.textContent=tr('Publishing…','正在发布…');
    try{
      const result=await request('',data);
      busy=false;filter.value='all';
      await read(result.created?tr('Published.','已发布。'):tr('Already listed.','已存在。'));
    }catch(error){
      status.textContent=error.message==='409'?tr('Design board at capacity.','设计列表已满。'):tr('Post unconfirmed. Refresh to check the board.','发布结果未确认，请刷新列表。');
    }finally{busy=false;controls()}
  }
  filter.onchange=draw;
  selectDesign(null);switchTab(false);
  const observer=new MutationObserver(()=>{
    if(!root.hidden){observer.disconnect();read()}
  });
  if(root.hidden)observer.observe(root,{attributes:true,attributeFilter:['hidden']});else read();
}
