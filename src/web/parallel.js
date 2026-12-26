import {mountLibrary} from './parallel-library.js';
import {mountPins} from './parallel-pins.js';
import {mountStage} from './parallel-stage.js';
import {icon} from './icons.js';
import {assess,validateDesign} from './builder.js';
import {mountEntry} from './parallel-entry.js';
import {reviewChip,extendInputs} from './parallel-core.js';
import {drawComparison} from './parallel-visual.js';
import {askReviewer} from './parallel-agent.js';

const letter=i=>String.fromCharCode(65+i);
const range=n=>Array.from({length:n},(_,i)=>i);
const ratio=(n,total)=>Number((100*n/total).toFixed(2))+'%';
const download=(name,data,type='application/json')=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};

export function mountParallel(root,t){
  const language=document.documentElement.dataset.locale;
  const title=t('Parallel Reality','平行推演','সমান্তরাল বিশ্লেষণ');
  const draftName=t('Builder draft','编辑器草稿','বিল্ডারের খসড়া');
  const replay=t('Replay','重放','রিপ্লে');
  const original=t('Original','原始','মূল');
  const alternate=t('What if','假设','পরিবর্তিত');
  const all=t('All inputs','全部输入','সব ইনপুট');
  const back=t('Builder','编辑器','বিল্ডার');
  const save=t('Export report','导出报告','রিপোর্ট ডাউনলোড');
  const question=t('Ask about G1 or A=1…','试试提问 G1 或 A=1…','G1 বা A=1 নিয়ে প্রশ্ন করুন…');
  const fromFile=t('Import chip JSON','导入芯片 JSON','চিপ JSON আনুন');
  const compare=t('Compare versions','比较版本','সংস্করণ তুলনা');
  const csv=t('Import input data','导入输入数据','ইনপুট ডেটা আনুন');
  const ico=id=>icon(id).outerHTML;
  const modeLabels={
    multi:t('Set multiple inputs','设置多个输入','একাধিক ইনপুট'),
    pin:t('Fix an input','固定输入','ইনপুট স্থির করুন'),
    flip:t('Invert an input','反转输入','ইনপুট উল্টান'),
    gate:t('Simulate a stuck gate','模拟门故障','গেট আটকে গেলে'),
    compare
  };
  root.innerHTML=`
    <div class="pr-head pr-intro">
      <div><h1>${title}</h1><div class="pr-sub" id="pr-meta"></div></div>
      <div class="pr-flex">
        <button id="pr-edit" aria-controls="pr-setup" aria-expanded="false">${ico('settings')}${t('Change test','更改测试','পরীক্ষা বদলান')}</button>
        <button id="pr-library" aria-haspopup="dialog">${ico('save')}${t('Saved tests','已存测试','সংরক্ষিত পরীক্ষা')}</button>
        <button id="pr-start" class="pr-strong"></button>
      </div>
    </div>
    <div class="pr-card pr-stats">
      <div>${ico('templates')}<strong id="pr-total"></strong><span>${t('Test cases','测试用例','পরীক্ষা')}</span></div>
      <div>${ico('parallel')}<strong id="pr-count"></strong><span>${t('Changed','已变化','বদলেছে')} <b id="pr-rate"></b></span></div>
      <div>${ico('rise')}<strong id="pr-rises"></strong><span>${t('From 0 to 1','从 0 到 1','০ থেকে ১')}</span></div>
      <div>${ico('fall')}<strong id="pr-falls"></strong><span>${t('From 1 to 0','从 1 到 0','১ থেকে ০')}</span></div>
    </div>
    <div class="pr-card pr-stage" id="pr-stage"></div>
    <div class="pr-card pr-timeline">
      <div class="pr-controls">
        <button id="pr-prev">${ico('back')}</button>
        <button id="pr-play" class="pr-strong"></button>
        <button id="pr-next">${ico('next')}</button>
        <span id="pr-index"></span>
        <input type="range" id="pr-scrub" min="0" step="1" aria-label="${replay}">
        <select id="pr-speed" aria-label="${t('Replay speed','重放速度','রিপ্লের গতি')}"><option>0.5×</option><option selected>1×</option><option>2×</option><option>4×</option></select>
      </div>
    </div>
    <div class="pr-head pr-settings" id="pr-settings">
      <h2>${t('Test settings','测试设置','পরীক্ষার সেটিংস')}</h2>
      <div class="pr-flex">
        <a href="#builder">${ico('builder')}${back}</a>
        <button id="pr-export">${ico('downfile')}${save}</button>
      </div>
    </div>
    <div class="pr-setup pr-card" id="pr-setup">
      <label>${t('Chip','芯片','চিপ')}<select id="pr-source"></select></label>
      <label>${t('Scenario','情景','পরিস্থিতি')}<select id="pr-mode"></select></label>
      <label id="pr-part-label"><span></span><select id="pr-part"></select></label>
      <label id="pr-force">${t('Set to','设为','মান')}<select id="pr-value"><option>0</option><option>1</option></select></label>
      <label>${t('Test data','测试数据','পরীক্ষার ডেটা')}<select id="pr-data"></select></label>
      <button id="pr-entry" aria-haspopup="dialog"></button>
    </div>
    <div class="pr-card" id="pr-multi" hidden></div>
    <div class="pr-extension" id="pr-extension" hidden>
      <label>${t('Test inputs','测试输入数','ইনপুট সংখ্যা')}<select id="pr-width"></select></label>
      <span id="pr-extension-info"></span>
      <button id="pr-reset-width">${t('Use original','还原原始芯片','মূল চিপে ফিরুন')}</button>
    </div>
    <div class="pr-alert" id="pr-alert" role="status"></div>
    <div id="pr-diagrams"></div>
    <div class="pr-card pr-waveform">
      <div class="pr-scope"><div><b>${original}</b><b>${alternate}</b></div><div id="pr-wave"></div></div>
    </div>
    <div class="pr-lower">
      <div class="pr-card pr-analysis">
        <h2>${ico('review')}${t('Design checks','设计检查','নকশা যাচাই')}</h2>
        <div id="pr-checks"></div><h3>${t('Input sensitivity','输入敏感度','ইনপুটের প্রভাব')}</h3>
        <p>${t('How often does flipping one input change the output? Select a pin to test it.','翻转一个输入时，输出有多常改变？选择引脚进行测试。','একটি ইনপুট উল্টালে কতবার আউটপুট বদলায়? পরীক্ষা করতে পিন বাছুন।')}</p>
        <div id="pr-sensitivity"></div>
      </div>
      <div class="pr-card pr-chat">
        <h2>${ico('copilot')}${t('Ask Parallel SI','咨询 Parallel SI','Parallel SI-কে জিজ্ঞেস করুন')}</h2>
        <div id="pr-conversation" role="log"></div>
        <div id="pr-quick" class="pr-flex"></div>
        <form id="pr-ask"><input maxlength="400" autocomplete="off" required placeholder="${question}" aria-label="${question}"><button class="pr-strong" aria-label="${t('Send','发送','পাঠান')}">${ico('next')}</button></form>
        <label class="pr-online"><input type="checkbox" id="pr-online">${t('Use online AI · Sends your question and summary statistics only.','使用在线 AI · 仅发送问题与汇总数据。','অনলাইন AI · শুধু প্রশ্ন ও সারসংক্ষেপ পাঠায়।')}</label>
      </div>
    </div>
    <div class="pr-card pr-log">
      <div class="pr-head"><h2>${t('Case explorer','用例详情','পরীক্ষার ফলাফল')}</h2><div class="pr-flex">
      <label><input type="checkbox" id="pr-filter">${t('Changed only','仅显示变化','শুধু পরিবর্তন')}</label>
      <button id="pr-csv">${ico('downfile')}CSV</button></div></div>
      <div id="pr-rows"></div><div id="pr-pager" class="pr-flex"></div>
    </div>
    <p class="pr-foot">${t('Logical simulation only. Replay speed is illustrative. Results describe the tested inputs and do not predict physical timing or future demand.','仅模拟逻辑。播放速度仅作演示。结果基于测试输入，不预测硬件时序或未来需求。','শুধু লজিক সিমুলেশন। গতি উদাহরণমাত্র। ফলাফল পরীক্ষিত ইনপুটের জন্য, হার্ডওয়্যারের সময় বা ভবিষ্যৎ চাহিদার পূর্বাভাস নয়।')}</p>
    <dialog id="pr-saved"></dialog>
    <dialog id="pr-import"></dialog>
    <input type="file" id="pr-chip-file" hidden accept=".json">
  `;
  const $=id=>root.querySelector('#pr-'+id);
  const add=(parent,tag,text,cls='')=>{
    const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el;
  };
  const options=(el,items,value)=>{
    el.replaceChildren(...items.map(([v,label])=>new Option(label,v)));
    el.value=String(value);
  };
  const action=(el,name)=>{el.title=name;el.setAttribute('aria-label',name)};
  action($('prev'),t('Previous case','上一条','আগের ফলাফল'));
  action($('next'),t('Next case','下一条','পরের ফলাফল'));
  options($('mode'),Object.entries(modeLabels),'multi');
  let draft,chip,choices=[],extras=[],scenario,report,samples=null,pos=0,page=0,timer=null,request=null,picked=null;
  let uploadFor='source',session=0,custom=null;
  let originalChip,holds;
  const variants=new Map(),widthStates=new Map();
  const inputLabel=n=>t(n+' inputs',n+' 个输入',n+'টি ইনপুট');
  const active=()=>location.hash.split('?')[0]==='#parallel';
  const bits=k=>range(chip.design.inputs).map(i=>k>>i&1);
  const label=item=>item.name?item.name+(item.version?' · v'+item.version:''):draftName+(item.target?' · '+item.target:'');
  const note=message=>{$('alert').textContent=message};
  const stage=mountStage($('stage'),t,ico,()=>stop());
  const updateReplay=running=>{
    const text=running?t('Pause replay','暂停回放','রিপ্লে থামান'):t('Start replay','开始回放','রিপ্লে চালান');
    $('start').innerHTML=ico(running?'pause':'play')+text;
    $('play').innerHTML=ico(running?'pause':'play');
    action($('play'),text);
  };
  const stop=()=>{
    clearInterval(timer);timer=null;
    updateReplay(false);
  };
  function clearChat(){
    request?.abort();request=null;
    $('conversation').replaceChildren();
    $('ask').reset();
    $('ask').querySelector('button').disabled=false;
    $('online').checked=false;
  }
  function dataSelect(){
    const items=[['all',all+' · '+2**chip.design.inputs]];
    if(custom)items.push(['sample',t('My rows','自定义数据','আমার সারি')+' · '+custom.length]);
    items.push(['manual',t('Enter rows…','手动输入…','সারি লিখুন…')],
      ['generate',t('Generate rows…','生成数据…','সারি তৈরি করুন…')],['import',csv+'…']);
    $('entry').textContent=custom?t('Edit data','编辑数据','ডেটা বদলান'):t('+ Add data','+ 添加数据','+ ডেটা যোগ করুন');
    options($('data'),items,samples?'sample':'all');
  }
  const pinPanel=mountPins($('multi'),t,values=>{
    if(values.length!==chip.design.inputs)resizeTest(values.length,undefined,values);
    else setPins(values,true);
  },()=>{
    stop();
    for(let n=1;n<=report.total;n++){
      const i=(pos+n)%report.total;
      if(report.rows[i].changed){select(i);stage.focusAgent(2);break}
    }
  });
  function setPins(values,keepCase=false){
    holds=values;
    scenario={type:'multi',values};
    run(keepCase);
  }
  function configure(mode,index=0,value=0){

    stop();
    const other=choices.map((r,i)=>[i,label(r)]).filter(([i])=>choices[i]!==chip&&choices[i].design.inputs===chip.design.inputs);
    const parts=mode==='compare'?[...other,['upload',fromFile+'…']]:
      range(mode==='gate'?chip.design.gates.length:chip.design.inputs).map(i=>[i,mode==='gate'?'G'+(i+1):letter(i)]);
    if(mode==='compare'&&!other.length){
      $('mode').value=scenario.type;
      upload('compare');return;
    }
    $('mode').value=mode;
    $('multi').hidden=mode!=='multi';
    $('part-label').hidden=mode==='multi';
    $('setup').classList.toggle('pr-multiple',mode==='multi');
    if(mode==='multi'){
      $('force').hidden=true;
      setPins(holds??range(chip.design.inputs).map(i=>i===index?value:null));
      return;
    }
    $('part-label').firstChild.textContent=mode==='compare'?t('Against','对比','তুলনা'):mode==='gate'?t('Gate','逻辑门','গেট'):t('Input','输入','ইনপুট');
    $('force').hidden=!['gate','pin'].includes(mode);
    if(mode==='compare'&&!other.some(([i])=>i===index))index=other[0][0];
    options($('part'),parts,index);
    if((mode==='pin'||mode==='flip')&&chip.design.inputs<8){
      const group=document.createElement('optgroup');
      group.label=t('Extend test only','仅扩展测试','শুধু পরীক্ষায় যোগ করুন');
      for(const [width,variant] of variants){
        if(width<=chip.design.inputs)continue;
        const rule=variant.target||t('Output XOR','输出 XOR','আউটপুট XOR');
        group.append(new Option(letter(width-1)+' · '+inputLabel(width)+' · '+rule,'extend-'+width));
      }
      if(group.children.length)$('part').append(group);
    }
    $('value').value=value;
    scenario=mode==='compare'?{type:mode,design:choices[index].design}:{type:mode,index,value};
    run();
  }
  function resizeTest(width,selected,multiValues){
    if(!variants.has(width))return;
    widthStates.set(chip.design.inputs,{samples,custom,scenario,holds});
    chip=variants.get(width);
    const previous=widthStates.get(width);
    samples=previous?.samples??null;
    custom=previous?.custom??null;
    const carried=holds;
    holds=previous?.holds;
    const extended=chip!==originalChip;
    $('extension').hidden=!extended;
    $('width').value=width;
    if(extended){
      const rule=chip.target||t('Original output XOR extra inputs','原始输出与新增输入异或','মূল আউটপুট ও অতিরিক্ত ইনপুটের XOR');
      $('extension-info').textContent=rule+' · '+t('Test copy only. Your chip stays unchanged.','仅测试副本。原始芯片保持不变。','শুধু পরীক্ষার কপি। মূল চিপ অপরিবর্তিত আছে।');
    }
    dataSelect();
    if(multiValues){
      holds=multiValues;
      configure('multi');
      return;
    }
    if(selected===undefined&&previous){
      const prior=previous.scenario;
      const part=prior.type==='compare'?choices.findIndex(c=>c.design===prior.design):prior.index;
      configure(prior.type,part,prior.value??0);
      return;
    }
    if(scenario.type==='multi'){
      holds=range(width).map(i=>carried[i]??null);
      configure('multi');
      return;
    }
    const index=selected??Math.min(scenario.index??0,width-1);
    configure(scenario.type==='flip'?'flip':'pin',index,scenario.value??0);
  }
  $('width').onchange=()=>resizeTest(+$('width').value);
  $('reset-width').onclick=()=>{
    resizeTest(originalChip.design.inputs);
    $(scenario.type==='multi'?'mode':'part').focus({preventScroll:true});
  };
  function choose(item){
    session++;stop();note('');samples=null;custom=null;
    const saved=document.getElementById('projects').reviewVersions?.()||[];
    choices=[draft,...saved,...extras];
    originalChip=chip=choices.includes(item)?item:draft;
    variants.clear();widthStates.clear();
    variants.set(chip.design.inputs,chip);
    for(let width=chip.design.inputs+1;width<=8;width++){
      try{
        const variant=extendInputs(originalChip,width);
        variants.set(width,{...variant,name:label(originalChip)+' · '+inputLabel(width),sample:originalChip.sample});
      }catch(error){
        if(error.message!=='capacity')throw error;
        break;
      }
    }
    $('extension').hidden=true;
    options($('width'),Array.from(variants.keys(),n=>[n,n+' · A'+(n>1?'–'+letter(n-1):'')]),chip.design.inputs);
    options($('source'),[...choices.map((r,i)=>[i,label(r)]),['upload',fromFile+'…']],choices.indexOf(chip));
    dataSelect();
    const {sensitivity}=reviewChip(chip);
    holds=null;
    configure('multi',sensitivity.indexOf(Math.max(...sensitivity)));
  }
  const library=mountLibrary($('saved'),t,ico,modeLabels,record=>{
    const {design,target,chipName,width,scenario:test}=record;
    // Rebuild the original chip and its temporary variants. The builder draft,
    // project versions and manually uploaded chips remain separate.
    extras=extras.filter(item=>!item.savedTest);
    const base={design,target,name:chipName,savedTest:true,sample:0};
    extras.push(base);
    if(test.type==='compare')extras.push({
      design:test.design,target:null,name:t('Saved comparison','保存的对比芯片','সংরক্ষিত তুলনা'),savedTest:true,sample:0
    });
    choose(base);
    if(width!==design.inputs)resizeTest(width);
    samples=custom=record.samples;
    dataSelect();
    if(test.type==='multi')holds=test.values;
    configure(test.type,test.type==='compare'?choices.length-1:test.index,test.value);
    editTest(true);
    root.scrollIntoView({block:'start'});
  });
  $('library').onclick=()=>{
    stop();
    library.show({
      chipName:label(originalChip).trim().slice(0,160)||draftName,
      design:originalChip.design,target:originalChip.target||null,
      width:chip.design.inputs,scenario,samples
    });
  };
  function enter(){
    library.close();
    if(!active()){stop();request?.abort();$('import').close();if($('edit').ariaExpanded==='true')editTest(false);return}
    if(draft)choose(picked||draft);
    picked=null;
  }
  window.addEventListener('tm-design',({detail})=>{
    draft={design:detail.design,target:detail.target,sample:detail.sample};
    if(active()&&(!chip||!chip.name))choose(draft);
  });
  window.addEventListener('tm-review',event=>{
    picked=event.detail;
    if(active())enter();else location.hash='parallel';
  });
  window.addEventListener('hashchange',enter);
  window.addEventListener('tm-workspace',()=>{
    session++;extras=[];picked=null;clearChat();stop();library.close();
    $('import').close();$('paste').value='';$('file').value='';$('chip-file').value='';
    if(draft)choose(draft);
  });
  function upload(forWhat){
    uploadFor=forWhat;
    $('chip-file').value='';$('chip-file').click();
  }
  $('chip-file').onchange=async e=>{
    const file=e.target.files[0],current=session;
    if(!file)return;
    try{
      if(file.size>1048576)throw Error();
      const raw=JSON.parse(await file.text());
      if(current!==session||!active())return;
      const design=validateDesign(raw.design??raw);
      if(raw.target)assess(design,raw.target);
      const entry={design,target:raw.target||null,name:file.name,sample:0};
      if(uploadFor==='compare'&&design.inputs!==chip.design.inputs)throw Error();
      extras.push(entry);
      if(uploadFor==='source')choose(entry);
      else{
        choices.push(entry);
        $('source').add(new Option(label(entry),choices.length-1),$('source').lastElementChild);
        configure('compare',choices.length-1);
      }
    }catch{note(t('Use a Builder JSON file. Compared chips must have the same input count.','请使用编辑器 JSON。比较的芯片必须输入数量相同。','বিল্ডারের JSON দিন। তুলনার জন্য সমান সংখ্যক ইনপুট প্রয়োজন।'))}
  };
  $('source').onchange=e=>{
    if(e.target.value==='upload'){
      e.target.value=choices.indexOf(originalChip);upload('source');
    }else choose(choices[+e.target.value]);
  };
  $('mode').onchange=e=>configure(e.target.value);
  $('part').onchange=e=>{
    if(e.target.value.startsWith('extend-')){
      const width=Number(e.target.value.slice(7));
      resizeTest(width,width-1);return;
    }
    if(e.target.value==='upload'){
      e.target.value=choices.findIndex(c=>c.design===scenario.design);upload('compare');
    }else configure(scenario.type,+e.target.value,+$('value').value);
  };
  $('value').onchange=()=>configure(scenario.type,scenario.index,+$('value').value);
  const header=()=>range(chip.design.inputs).map(letter).join(',');
  const editor=mountEntry($('import'),t,download,values=>{
    custom=samples=values;
    dataSelect();run();
  });
  function editRows(method){
    stop();dataSelect();
    editor(method,chip.design.inputs,custom);
  }
  $('entry').onclick=()=>editRows('manual');
  $('data').onchange=e=>{
    const method=e.target.value;
    if(method==='all'||method==='sample'){
      samples=method==='sample'?custom:null;
      dataSelect();run();
    }else editRows(method);
  };

  function run(keepCase=false){
    note('');stop();clearChat();
    report=reviewChip(chip,scenario,samples);
    const {total,changed,rises,falls,unused,totalCases,matches,sensitivity}=report;
    const {type,index,value}=scenario;
    const pin=letter(index??0);
    const settings=type==='multi'?scenario.values.flatMap((v,i)=>v===null?[]:[letter(i)+'='+v]):[];
    const pins=settings.join(', ')||t('All pins free','全部输入自由','সব পিন মুক্ত');
    const description=type==='multi'?pins:type==='pin'?t('Holding '+pin+' at '+value,'固定 '+pin+' 为 '+value,pin+' কে '+value+' রাখলে'):
      type==='flip'?t('Inverting '+pin,'反转 '+pin,pin+' উল্টালে'):
      type==='gate'?t('Holding G'+(index+1)+' at '+value,'固定 G'+(index+1)+' 为 '+value,'G'+(index+1)+' কে '+value+' রাখলে'):
      t('Switching designs','切换设计','নকশা বদলালে');
    const cases=samples?t('replayed rows','条记录','রিপ্লে সারি'):t('input combinations','种输入组合','ইনপুট সমন্বয়');
    $('meta').textContent=label(chip)+'  ·  '+description+(samples?'  ·  '+t('Custom data','自定义数据','নিজের ডেটা'):'');
    $('count').dataset.rate=$('rate').textContent=ratio(changed,total);
    $('count').closest('.pr-stats').classList.toggle('pr-large',total>=100);
    $('total').textContent=total.toLocaleString(language);
    $('count').textContent=changed.toLocaleString(language);
    $('rises').textContent=rises.toLocaleString(language);
    $('falls').textContent=falls.toLocaleString(language);
    const impact=t(
      description+' changes the output for '+changed+' of '+total+' '+cases+'.',
      description+'后，'+total+' '+cases+'中有 '+changed+' 个输出改变。',
      description+' '+total+'টি '+cases+' এর মধ্যে '+changed+'টির আউটপুট বদলায়।');
    const held=settings.length;
    $('quick').lastElementChild.hidden=type!=='multi'||!held;
    const short=held>3?t(held+' inputs held','已固定 '+held+' 个输入',held+'টি পিন স্থির'):description;
    stage.showReport(report,chip,short,type==='multi'?t(
      pins+' · '+changed+' of '+total+' outputs changed. '+(total-changed)+' stayed the same.',
      pins+' · '+total+' 个输出中 '+changed+' 个改变，'+(total-changed)+' 个不变。',
      pins+' · '+total+'টির মধ্যে '+changed+'টি আউটপুট বদলেছে। '+(total-changed)+'টি একই আছে।'):impact);
    if(type==='multi')pinPanel.update(scenario.values,Math.max(...variants.keys()),report);
    $('checks').replaceChildren();
    for(const [k,v] of [
      [t('Original vs target','原始与目标','মূল বনাম লক্ষ্য')+(chip.target?' · '+chip.target:''),matches===null?'—':matches+'/'+totalCases],
      [t('What if vs original target','假设与原始目标','পরিবর্তন বনাম মূল লক্ষ্য'),matches===null?'—':report.alternativeMatches+'/'+totalCases],
      [t('Unused gates','未用逻辑门','অব্যবহৃত গেট'),unused.length?unused.map(i=>'G'+(i+1)).join(', '):'0']
    ]){
      const item=add($('checks'),'div','');add(item,'span',k);add(item,'b',v);
    }
    if(type==='multi'&&held){
      add($('checks'),'h3',t('Release one pin','逐个解除固定','একটি পিন ছেড়ে দেখুন'));
      add($('checks'),'p',t('How often would the test output change if only this pin returned to its original value?',
        '如果仅此引脚恢复原值，测试输出会改变多少次？','শুধু এই পিনটি মূল মানে ফিরলে কতবার পরীক্ষার ফল বদলাবে?'));
      report.releaseChanges.forEach((count,i)=>{
        if(count===null)return;
        const item=add($('checks'),'div','');
        add(item,'span',letter(i)+' = '+scenario.values[i]);
        add(item,'b',count+' / '+total+' · '+ratio(count,total));
      });
    }
    if(report.firstMismatch){
      const {k,expected,actual}=report.firstMismatch;
      const pins=bits(k).map((v,i)=>letter(i)+'='+v).join(', ');
      add($('checks'),'p',t('First mismatch at '+pins+'. Expected '+expected+', got '+actual+'.',
        '首个不符的输入为 '+pins+'。预期 '+expected+'，实际 '+actual+'。',
        'প্রথম অমিল '+pins+'। প্রত্যাশিত আউটপুট '+expected+', পাওয়া গেছে '+actual+'।'));
    }
    add($('checks'),'p',t('Target checks use every original input, even during a replay.','即使回放历史数据，目标检查仍使用全部原始输入。','রিপ্লেতেও মূল সব ইনপুট দিয়ে লক্ষ্য যাচাই হয়।'));
    $('sensitivity').replaceChildren();
    sensitivity.forEach((n,i)=>{
      const b=add($('sensitivity'),'button','');
      add(b,'b',letter(i));const meter=add(b,'meter','');meter.max=totalCases;meter.value=n;meter.setAttribute('aria-label',letter(i));
      add(b,'span',ratio(n,totalCases));
      b.onclick=()=>{configure('flip',i);$('mode').focus();root.scrollIntoView({block:'start'})};
    });
    $('filter').checked=false;
    $('scrub').max=total-1;
    for(const id of ['prev','next','scrub','play','start','speed'])$(id).disabled=total===1;
    const first=report.rows.findIndex(row=>row.k===chip.sample);
    page=-1;
    const changedRow=report.rows.findIndex(r=>r.changed);
    select(keepCase?pos:samples?0:!report.rows[first]?.changed&&changedRow>=0?changedRow:Math.max(0,first));
  }
  function wave(){
    const {total,rows}=report;
    // Render every edge in the visible run. Pan the window for long histories.
    const count=Math.min(total,64);
    const start=Math.max(0,Math.min(total-count,pos-Math.floor(count/2)));
    const slice=rows.slice(start,start+count);
    const w=1000/count;
    const signal=(key,y)=>slice.map((r,i)=>(i?'V':'M0 ')+(y-r[key]*17)+'H'+(i+1)*w).join('');
    $('wave').innerHTML=`<svg viewBox="0 0 1000 60" width="100%" height="60" preserveAspectRatio="none" aria-hidden="true">
      ${slice.map((r,i)=>`<rect x="${w*i}" width="${w}" height="60" fill="${r.changed?'var(--pr-purple)':'var(--muted)'}" opacity="${r.changed?'.08':'.015'}" stroke="var(--muted)"/>`).join('')}
      <path d="${signal('a',23)}" stroke="var(--green)"/><path d="${signal('b',53)}" stroke="var(--pr-purple)"/>
      <path d="M${w*(pos-start+.5)} 0v60" stroke="var(--ink)" stroke-dasharray="3 3"/></svg>`;
    $('wave').onclick=e=>{
      const r=$('wave').getBoundingClientRect();
      stop();select(start+Math.max(0,Math.min(count-1,Math.floor((e.clientX-r.left)/r.width*count))));
    };
  }
  function select(i){
    const {rows,total}=report;
    pos=(i+total)%total;
    const row=rows[pos];
    $('index').textContent=(pos+1)+' / '+total;
    $('scrub').value=pos;
    stage.showCase(row,pos,total);
    if(scenario.type==='multi')pinPanel.showCase(row,pos);
    drawComparison($('diagrams'),{design:chip.design,altDesign:scenario.design||chip.design,row,language,animate:true,scenario});
    wave();
    const idx=$('filter').checked?rows.slice(0,pos+1).filter(r=>r.changed).length-1:pos;
    const nextPage=Math.max(0,Math.floor(idx/8));
    if(page!==nextPage){page=nextPage;table()}
    else highlight();
  }
  function highlight(){
    for(const el of $('rows').querySelectorAll('[data-i]'))el.setAttribute('aria-pressed',String(+el.dataset.i===pos));
  }
  const editLabel=$('edit').innerHTML;
  const settingsTitle=$('settings').querySelector('h2'),settingsLabel=settingsTitle.textContent;
  function editTest(open){
    const anchor=open?root.querySelector('.pr-intro'):$('settings');
    anchor.after($('setup'),$('multi'),$('extension'),$('alert'));
    $('edit').setAttribute('aria-expanded',String(open));
    $('edit').innerHTML=open?ico('close')+t('Done','完成','সম্পন্ন'):editLabel;
    settingsTitle.textContent=open?t('Circuit comparison','电路对比','সার্কিট তুলনা'):settingsLabel;
    if(open)$('mode').focus({preventScroll:true});
  }
  function play(){
    if(timer){stop();return}
    updateReplay(true);
    stage.focusAgent(2);
    timer=setInterval(()=>select(pos+1),1400/parseFloat($('speed').value));
  }
  $('prev').onclick=()=>{stop();stage.focusAgent(2);select(pos-1)};
  $('next').onclick=()=>{stop();stage.focusAgent(2);select(pos+1)};
  $('scrub').oninput=e=>{stop();stage.focusAgent(2);select(+e.target.value)};
  $('speed').onchange=()=>{if(timer){stop();play()}};
  $('play').onclick=play;
  $('start').onclick=()=>{
    if($('edit').ariaExpanded==='true')editTest(false);
    play();
  };
  $('edit').onclick=()=>{
    stop();
    editTest($('edit').ariaExpanded!=='true');
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  $('filter').onchange=()=>{stop();page=0;table()};
  function table(){
    const ids=range(report.total).filter(i=>!$('filter').checked||report.rows[i].changed);
    const pages=Math.ceil(ids.length/8);
    $('rows').replaceChildren();$('pager').replaceChildren();
    if(!ids.length){
      add($('rows'),'p',t('No changed outputs.','输出均未变化。','কোনো আউটপুট বদলায়নি।'));return;
    }
    const headings=add($('rows'),'div','','pr-grid');
    for(const name of ['#',header().replaceAll(',',''),t('Test input','测试输入','পরিবর্তিত'),original,alternate])add(headings,'b',name);
    for(const i of ids.slice(page*8,page*8+8)){
      const row=report.rows[i];
      const el=add($('rows'),'button','','pr-grid');
      el.dataset.i=i;el.classList.toggle('pr-diff',row.changed);
      for(const n of [i+1,bits(row.k).join(''),bits(row.altK).join(''),row.a,row.b])add(el,'span',n);
      el.onclick=()=>{stop();select(i);$('diagrams').scrollIntoView({block:'center'})};
    }
    highlight();
    if(pages>1){
      const prev=add($('pager'),'button','‹'),text=add($('pager'),'span',(page+1)+' / '+pages),next=add($('pager'),'button','›');
      prev.disabled=!page;next.disabled=page===pages-1;
      action(prev,t('Previous page','上一页','আগের পাতা'));action(next,t('Next page','下一页','পরের পাতা'));
      prev.onclick=()=>{stop();page--;table()};next.onclick=()=>{stop();page++;table()};
    }
  }
  $('csv').onclick=()=>download('parallel-reality.csv',[
    'case,'+header()+','+header().split(',').map(pin=>'test_'+pin).join(',')+',original,alternative,changed',
    ...report.rows.map((r,i)=>[i+1,...bits(r.k),...bits(r.altK),r.a,r.b,+r.changed].join(','))
  ].join('\n'),'text/csv');
  $('export').onclick=()=>{
    const {rows,...metrics}=report;
    download('parallel-reality.json',JSON.stringify({
      format:'TapeMind Parallel Reality v1',design:chip.design,target:chip.target,scenario,
      mode:samples?'history':'exhaustive',inputOrder:'A is bit 0',metrics,
      cases:rows.map(({k,altK,a,b,changed})=>({k,altK,a,b,changed}))
    },null,2));
  };
  const input=$('ask').querySelector('input');
  $('jump').onclick=()=>{stop();input.focus();$('ask').scrollIntoView({block:'center'})};
  for(const prompt of [
    t('Trace this case','追踪当前用例','এই সারির পথ দেখান'),
    t('Why did it change?','为什么变化？','কেন বদলেছে?'),
    t('Verify my chip','验证芯片','চিপ যাচাই করুন'),
    t('How can I optimize?','如何优化？','কীভাবে উন্নত করব?'),
    t('Release one pin','解除一个引脚','একটি পিন ছেড়ে দেখুন')
  ])add($('quick'),'button',prompt).onclick=()=>{input.value=prompt;$('ask').requestSubmit()};
  $('ask').onsubmit=async e=>{
    e.preventDefault();
    const question=input.value.trim();
    if(!question||request)return;
    const controller=new AbortController();
    request=controller;
    const button=$('ask').querySelector('button');
    button.disabled=true;
    const log=$('conversation');
    add(log,'p',question,'pr-q');
    input.value='';
    const answer=add(log,'p',t('Reviewing…','正在分析…','বিশ্লেষণ চলছে…'),'pr-a');
    log.scrollTop=log.scrollHeight;
    try{
      stop();
      const summary={...report,position:pos,design:chip.design,inputs:chip.design.inputs,gateCount:chip.design.gates.length,scenario,sampled:!!samples};
      answer.textContent=await askReviewer({question,summary,language,signal:controller.signal,cloud:$('online').checked,
        onLocal:text=>{
          if(request!==controller)return;
          answer.textContent=text+'\n'+t('Checking with online AI…','正在咨询在线 AI…','অনলাইন AI পরামর্শ আসছে…');
          log.scrollTop=log.scrollHeight;
        }});
    }catch{answer.textContent=t('Review unavailable. Try again.','分析失败，请重试。','আবার চেষ্টা করুন।')}
    finally{if(request===controller){button.disabled=false;request=null;log.scrollTop=log.scrollHeight}}
  };
}
