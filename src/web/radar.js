// Read-only, bounded snapshots of registered processors. No background job or claimed finality.
import { NETWORKS, LIVE_EXAMPLES } from '../core/networks.js';
import { FUNCTIONS, ERC1967_IMPLEMENTATION_SLOT, createTapeOutAdapter } from '../core/adapter.js';
import { decodeUint, decodeBool, decodeAddress, decodeWords, decodeBytes, encAddress, encUint } from '../core/abi.js';
import { createRpcClient } from '../core/rpc.js';
import { sha256Hex, toQuantity } from '../core/hex.js';

const targets = LIVE_EXAMPLES.map(({network,processor}) => ({network:NETWORKS[network],processor}));
const valid = n => Number.isSafeInteger(n) && n >= 1;
export async function readIndex(index, watch = [], search = null, fetchImpl = globalThis.fetch, at = null) {
  const {network:n,processor} = targets[index];
  if (!n.live || watch.length > 5 || !watch.every(valid) || (search !== null && !valid(search))) throw Error();
  const rpc = createRpcClient({url:n.defaultRpc,fetchImpl,maxCalls:32,maxRetries:0,timeoutMs:10000});
  const adapter = createTapeOutAdapter(rpc,n);
  if (await adapter.chainId() !== n.chainId) throw Error();
  if(at!==null&&!valid(at))throw Error();
  const head = await adapter.block(at??'latest');
  if(at!==null && (head.number!==at||!valid(head.timestamp)||head.timestamp>Date.now()/1000+60))throw Error();
  if (!valid(head.number) || !/^0x[0-9a-f]{64}$/i.test(head.hash) ||
      (at===null && Math.abs(Date.now()/1000-head.timestamp) > n.staleAfterSeconds)) throw Error();
  const tag = toQuantity(head.number);
  const call = (to,key,param='') => ['eth_call',[{to,data:FUNCTIONS[key].sel+param},tag]];
  const required = row => { if (!row.ok) throw row.error; return row.result; };
  const [count,seal,slot,registered,next] = (await rpc.batch([
    call(n.factory,'cpuCount'),call(n.factory,'isSealed'),
    ['eth_getStorageAt',[n.factory,ERC1967_IMPLEMENTATION_SLOT,tag]],
    call(n.factory,'isCPU',encAddress(processor)),call(processor,'nextId')
  ])).map(required);
  if (!decodeBool(registered)) throw Error();
  const implementation = decodeAddress(slot);
  const cpuCount = Number(decodeUint(count,{maxBits:53}));
  const nextId = Number(decodeUint(next,{maxBits:53}));
  const ids = [...new Set([...watch,search,...Array.from({length:8},(_,i)=>nextId-i-1)].filter(valid))];
  const data = await rpc.batch([...ids.map(id=>call(processor,'circuitInfo',encUint(id))),
    ...watch.map(id=>call(processor,'netlist',encUint(id)))]);
  const rows = [];
  for (const [i,id] of ids.entries()) {
    const pos = watch.indexOf(id);
    if (!data[i].ok || (pos >= 0 && !data[ids.length+pos].ok)) {
      if (rpc.stopped) throw rpc.stopped;
      rows.push({id,unavailable:true});
      continue;
    }
    const [inputs,outputs,state,gates] = decodeWords(data[i].result,4,32).map(Number);
    const row = {id,inputs,outputs,state,gates};
    if (pos >= 0) row.digest = await sha256Hex(decodeBytes(data[ids.length+pos].result,{maxLen:2097152}));
    rows.push(row);
  }
  const confirmed=await adapter.block(head.number);
  if (confirmed.number!==head.number||confirmed.timestamp!==head.timestamp||confirmed.hash !== head.hash) throw Error();
  return {chainId:n.chainId,block:head.number,hash:head.hash,observedAt:new Date(head.timestamp*1000).toISOString(),
    processor,implementation,factoryPinMatches:implementation===n.factoryImplementation,
    sealed:decodeBool(seal),cpuCount,nextId,rows};
}

export function mount(root,zh) {
  const t=(en,cn)=>zh?cn:en;
  const node=(parent,tag,text='',cls='')=>{
    const el=document.createElement(tag);
    el.textContent=text;el.className=cls;parent.append(el);return el;
  };
  const btn=(parent,name,fn)=>{
    const el=node(parent,'button',name);el.type='button';el.onclick=fn;return el;
  };
  root.classList.add('tm-radar');
  node(root,'small',t('TAPEOUT / READ ONLY','TAPEOUT / 只读'));
  node(root,'h1',t('Circuit radar','电路雷达'));
  node(root,'p',t('Index the eight latest IDs on a selected processor. Reads share the processor and circuit IDs with the displayed public RPC.','索引选定处理器的最新八个编号。读取会向下方公共 RPC 发送处理器和电路编号。'));
  const panel=node(root,'article');
  const label=node(panel,'label',t('Network and processor','网络和处理器'));
  const picker=node(label,'select');
  for(const {network,processor} of targets) picker.add(new Option(network.name+' · '+processor.slice(0,8)+'…'+processor.slice(-4)));
  const source=node(panel,'p');
  const controls=node(panel,'form');
  const query=node(controls,'input');
  query.placeholder=t('Optional circuit ID','可选电路编号');
  query.setAttribute('aria-label',query.placeholder);query.inputMode='numeric';query.maxLength=15;
  const refresh=node(controls,'button',t('Read index','读取索引'),'primary');
  const toggle=btn(controls,'',()=>{auto=!auto;update();if(auto&&!busy)scan();});
  const status=node(panel,'p');status.setAttribute('role','status');
  const persistence=node(panel,'p');
  node(panel,'h2',t('My watchlist','我的关注'));
  node(panel,'p',t('Track up to five netlists per processor. Monitoring runs every 60 seconds on the selected processor while this tab is visible. Reload stops polling. Alerts stay in this browser.','每个处理器最多关注五个网表。页面可见时，每 60 秒监测所选处理器，刷新页面后停止。提醒仅保存在此浏览器。'));
  const digestButton=btn(panel,t('Enable local AI summaries','启用本地 AI 摘要'),()=>{
    summaries=!summaries;
    digestButton.textContent=summaries?t('Stop AI summaries','停止 AI 摘要'):t('Enable local AI summaries','启用本地 AI 摘要');
    memo.textContent=summaries?t('On next scan. Load a model in Copilot first.','下次扫描时生成。请先在助手中载入模型。'):'';
  });
  let summaries=false;
  const memo=node(panel,'p');memo.id='radar-note';memo.setAttribute('role','status');
  let digestId=0;
  const chips=node(panel,'div','','actions');
  const alerts=node(panel,'ol');alerts.setAttribute('aria-live','polite');
  const archive=node(root,'article');
  node(archive,'h2',t('Historical snapshot','历史快照'));
  node(archive,'p',t('Read one circuit at a past block on the selected processor. Requires archive RPC support. This does not change your watchlist or verify the logic.','在所选处理器的历史区块上读取电路。需要存档节点，不更改关注列表，也不验证逻辑。'));
  const form=node(archive,'form');
  const fields=[t('Block number','区块编号'),t('Circuit ID','电路编号')].map(label=>{
    const n=node(form,'input');n.placeholder=label;n.setAttribute('aria-label',label);n.required=true;n.pattern='[1-9][0-9]{0,14}';n.inputMode='numeric';return n;
  });
  const replay=node(form,'button',t('Read past block','读取历史区块'));
  const record=node(archive,'pre');record.setAttribute('role','status');
  let ticket=0;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(auto||busy||replay.disabled)return;
    const id=++ticket;
    replay.disabled=true;
    const [at,circuit]=fields.map(n=>Number(n.value));
    record.textContent=t('Reading…','读取中…');
    try{
      const result=await readIndex(picker.selectedIndex,[circuit],null,globalThis.fetch,at);
      const row=result.rows.find(x=>x.id===circuit);
      if(!row?.digest||circuit>=result.nextId)throw Error();
      if(id===ticket)record.textContent=JSON.stringify({...result,rows:[row]},null,2);
    }catch{if(id===ticket)record.textContent=t('Historical read unavailable. Check the block, circuit and archive support.','历史读取不可用。请检查区块、电路和存档支持。')}
    finally{if(id===ticket)replay.disabled=auto||busy}
  };
  const view=node(root,'article');
  let auto=false,busy=false,timer,watched,events,baseline;
  const key=()=> 'tm.radar.v1.'+targets[picker.selectedIndex].processor;
  function persist(){
    try{localStorage.setItem(key(),JSON.stringify({watched,events,baseline}))}
    catch{persistence.textContent=t('Changes only retained in memory.','更改仅保留在内存中。')}
  }
  function start(){
    ticket++;record.textContent="";replay.disabled=false;
    const {network,processor}=targets[picker.selectedIndex];
    source.textContent=network.defaultRpc+' · '+processor;
    digestId++;memo.textContent='';watched=[];events=[];baseline={};
    try{
      const data=JSON.parse(localStorage.getItem(key())||'{}');
      if(Array.isArray(data.watched))watched=[...new Set(data.watched.filter(valid))].slice(0,5);
      if(Array.isArray(data.events))events=data.events.filter(x=>typeof x==='string').slice(0,12);
      if(data.baseline && typeof data.baseline==='object'&&!Array.isArray(data.baseline))baseline=data.baseline;
    }catch{persistence.textContent=t('Local storage unavailable.','本地存储不可用。')}
    auto=false;query.value='';status.textContent='';view.hidden=true;view.replaceChildren();update();
  }
  function update(){
    clearTimeout(timer);
    toggle.textContent=auto?t('Stop monitoring','停止监测'):t('Start monitoring','开始监测');
    toggle.disabled=busy&&!auto;
    if(auto||busy){ticket++;record.textContent="";replay.disabled=true}else replay.disabled=false;
    refresh.disabled=query.disabled=picker.disabled=busy;
    chips.replaceChildren();
    if(!watched.length)chips.textContent=t('Select Watch on an indexed circuit.','在已索引的电路中选择关注。');
    for(const id of watched)btn(chips,'#'+id+' ×',()=>{
      watched=watched.filter(x=>x!==id);delete baseline[id];persist();view.hidden=true;update();
    }).disabled=busy;
    for(const b of view.querySelectorAll('button'))b.disabled=busy||watched.length>=5;
    alerts.replaceChildren();
    for(const message of events)node(alerts,'li',message);
    if(auto&&!busy&&!document.hidden)timer=setTimeout(scan,60000);
  }
  function render(result){
    const {rows,chainId,block,hash,observedAt,nextId,cpuCount,sealed,factoryPinMatches,implementation}=result;
    view.replaceChildren();view.hidden=false;
    node(view,'small',t('OBSERVED BLOCK','观测区块')+' '+block+' · '+observedAt);
    node(view,'h2',cpuCount+' '+t('processors','个处理器')+' · '+t('Next ID','下个编号')+' '+nextId);
    node(view,'p',t('Single endpoint snapshot. No finality or correctness claim.','单节点快照，未确认最终性或正确性。'));
    if(!sealed)node(view,'p',t('Warning · Factory is not sealed','警告 · 工厂未封存'),'radar-warn');
    if(!factoryPinMatches)node(view,'p',t('Warning · Factory implementation differs from the project pin','警告 · 工厂实现与项目预设不同'),'radar-warn');
    const details=node(view,'details');
    node(details,'summary',t('Block hash and factory implementation','区块哈希与工厂实现'));
    node(details,'pre',hash+'\n'+implementation);
    let changes=0;
    function compare(k,value,name){
      if(Object.hasOwn(baseline,k)&&baseline[k]!==value){
        events.unshift(observedAt+' · '+name+' '+t('changed','变化')+' · #'+block);
        changes++;
      }
      baseline[k]=value;
    }
    compare('factory',implementation+':'+sealed,t('Factory','工厂'));
    compare('next',nextId,t('Next ID','下个编号'));
    compare('cpu',cpuCount,t('Processor count','处理器数量'));
    for(const row of rows){
      const {id,inputs,outputs,state,gates,digest,unavailable}=row;
      const item=node(view,'div','','radar-item');
      node(item,'b','#'+id);
      if(watched.includes(id))compare(id,JSON.stringify(row),'#'+id+' '+t('read or netlist','读取或网表'));
      if(unavailable){node(item,'span',t('Read unavailable','读取不可用'));continue}
      node(item,'span',inputs+' → '+outputs+' · '+gates+' '+t('gates','门')+' · '+state+' '+t('state','状态'));
      if(digest)node(item,'code','SHA-256 '+digest);
      else btn(item,t('Watch','关注'),()=>{
        if(busy||watched.includes(id)||watched.length>=5)return;
        watched.push(id);persist();scan();
      }).disabled=watched.length>=5;
    }
    events=events.slice(0,12);persist();
    if(changes)status.textContent+=t(' · New alerts ',' · 新提醒 ')+changes;
    const detail={chainId,block,cpuCount,processor:result.processor,nextId,indexed:rows.filter(x=>!x.unavailable).length,watched:watched.length,changes,factoryPinMatches,sealed,observedAt};
    window.dispatchEvent(new CustomEvent('tm-radar',{detail}));
    const id=++digestId;
    if(summaries){
      memo.textContent=t('Preparing summary…','正在生成摘要…');
      window.dispatchEvent(new CustomEvent('tm-summarize',{detail:{snapshot:detail,show:text=>{
        if(summaries&&digestId===id)memo.textContent=text;
      }}}));
    }
  }
  async function scan(){
    if(busy)return;
    const value=query.value.trim();
    if(value&&!/^[1-9][0-9]{0,14}$/.test(value)){
      auto=false;status.textContent=t('Enter a positive circuit ID.','请输入正整数编号。');update();return;
    }
    digestId++;memo.textContent='';busy=true;update();view.hidden=true;
    status.textContent=t('Reading a pinned block…','正在读取指定区块…');
    try{
      const result=await readIndex(picker.selectedIndex,watched,value?Number(value):null);
      status.textContent=t('Snapshot at block ','快照区块 ')+result.block;
      render(result);
    }catch{
      auto=false;view.hidden=true;
      status.textContent=t('Read unavailable or inconsistent. Monitoring stopped. No fresh data.','读取不可用或不一致，监测已停止。暂无新数据。');
    }finally{busy=false;update()}
  }
  picker.onchange=start;
  controls.onsubmit=e=>{e.preventDefault();scan()};
  document.addEventListener('visibilitychange',update);
  start();
}
