import {createPassport,diagnose,replayPassport,shareFragment,readFragment} from './passport-core.js';

export function mountPassport(root,t) {
  root.innerHTML=`<small>LOCAL ONLY — NOT TAPED OUT</small>
  <h1>${t('Circuit passport','电路护照','সার্কিট পাসপোর্ট')}</h1>
  <p>${t('Check every input against a rule. Shared links include the design and rule.','对照规则检查所有输入。分享链接包含设计和规则。','নিয়মের সাথে সব ইনপুট মিলিয়ে দেখুন। লিঙ্কে নকশা ও নিয়ম থাকবে।')}</p>
  <div class="pp-actions">
    <button id="pp-current">${t('Use builder design','使用编辑器设计','বর্তমান নকশা')}</button>
    <button id="pp-pick">${t('Replay JSON','重放 JSON','JSON যাচাই')}</button>
    <input id="pp-file" type="file" accept=".json" hidden>
  </div><p id="pp-note" role="status"></p><div id="pp-card"></div>`;
  const el=id=>root.querySelector('#pp-'+id);
  const note=msg=>{el('note').textContent=msg};
  const add=(parent,tag,text)=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    parent.append(n);return n;
  };
  const button=(parent,label,action)=>{add(parent,'button',label).onclick=action};
  function edit(r,sample=0) {
    if(!document.getElementById('b-target')){
      note(t('Builder unavailable.','编辑器不可用。','বিল্ডার উপলভ্য নয়।'));return;
    }
    window.dispatchEvent(new CustomEvent('tm-load',{detail:{...structuredClone(r.design),target:r.target,sample}}));
  }
  function download(pass,report){
    const content=report??JSON.stringify(pass,null,2);
    const type=report?'text/plain;charset=utf-8':'application/json';
    const url=URL.createObjectURL(new Blob([content],{type}));
    const a=document.createElement('a');
    a.href=url;
    a.download=(report?'report-':'passport-')+pass.dna.slice(2,10)+(report?'.txt':'.json');
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function reportText(pass,result){
    const {design,target,matched,total,depth,outputs,expected}=pass;
    const pins=Array.from({length:design.inputs},(_,i)=>String.fromCharCode(65+i));
    const signals=['0','1',...pins,...design.gates.map((_,i)=>'G'+(i+1))];
    const expectedLabel=t('Expected','预期','প্রত্যাশিত');
    const rows=Array.from({length:total},(_,i)=>{
      const bits=pins.map((_,j)=>(i>>j)&1);
      return [...bits,expected[i].padEnd(expectedLabel.length),outputs[i].padEnd(3),outputs[i]===expected[i]?'✓':'×'].join('   ');
    });
    return [
      'TapeMind  /  '+t('Circuit verification report','电路验证报告','সার্কিট যাচাই প্রতিবেদন'),
      pass.stage,'',
      target+' · '+result+' · '+matched+'/'+total+' '+t('matched','匹配','মিলেছে'),
      design.gates.length+' NAND · '+t('Depth','深度','গভীরতা')+' '+depth,'',
      t('Truth table','真值表','সত্যক সারণি'),
      [...pins,expectedLabel,'OUT'].join('   '),
      ...rows,'',
      t('Circuit','电路','সার্কিট'),
      ...design.gates.map(([a,b],i)=>'G'+(i+1)+' = NAND('+signals[a]+', '+signals[b]+')'),
      'OUT = '+signals.at(-1),'',
      t('Circuit DNA','电路指纹','সার্কিট ডিএনএ'),pass.dna,
      t('Passport digest','护照摘要','পাসপোর্ট হ্যাশ'),pass.digest,'',
      t('Checks the declared rule locally. Authorship, deployment and use remain unknown.','仅在本地检查声明的规则。作者、部署及使用情况未知。','স্থানীয় নিয়ম যাচাই করা হয়েছে। নির্মাতা, স্থাপনা ও ব্যবহার অজানা।')
    ].join('\n');
  }
  let latest,version=0,source='builder';
  async function show(kind,input) {
    const ticket=++version;
    source=kind;
    const card=el('card');
    card.replaceChildren();
    note(t('Recomputing…','正在重新计算…','পুনরায় যাচাই হচ্ছে…'));
    try {
      if(kind==='shared')input=readFragment(input);
      let pass;
      if(kind==='file') {
        if(input.size>32000)throw Error();
        pass=await replayPassport(JSON.parse(await input.text()));
      } else pass=await createPassport(input.design,input.target);
      if(ticket!==version)return;
      const {original:r,candidate}=diagnose(pass.design,pass.target);
      const k=r.mismatches[0], failed=k!==undefined;
      note(kind==='file'?t('File reproduced locally.','已在本地复现文件。','ফাইলটি স্থানীয়ভাবে পুনরুৎপাদিত হয়েছে।'):
        kind==='shared'?t('Shared design · recomputed locally','分享的设计 · 本地重算','শেয়ার করা নকশা · স্থানীয়ভাবে যাচাই'):
        t('Current builder design','当前编辑器设计','বিল্ডারের বর্তমান নকশা'));
      const article=add(card,'article');
      const result=failed?t('Rule mismatch','规则不匹配','নিয়ম মেলেনি'):t('Verified locally','本地验证通过','স্থানীয়ভাবে যাচাইকৃত');
      const badge=add(article,'div',result);
      badge.className='pp-badge';
      badge.dataset.result=failed?'mismatch':'match';
      add(article,'h2',pass.target+' · '+r.matched+'/'+r.total+' '+t('matched','匹配','মিলেছে'));
      add(article,'p',r.design.inputs+' '+t('inputs','输入','ইনপুট')+' · '+r.nandCount+' NAND · '+t('Depth','深度','গভীরতা')+' '+r.outputDepth);
      const actions=add(article,'div');actions.className='pp-actions';
      button(actions,t('Download report','下载报告','প্রতিবেদন ডাউনলোড'),()=>download(pass,reportText(pass,result)));
      button(actions,t('Export passport','导出护照','পাসপোর্ট ডাউনলোড'),()=>download(pass));
      button(actions,t('Copy design link','复制设计链接','নকশার লিঙ্ক কপি'),async()=>{
        const link=location.origin+location.pathname+shareFragment(pass);
        try {
          await navigator.clipboard.writeText(link);
          if(ticket===version)note(t('Link copied.','已复制链接。','লিঙ্ক কপি হয়েছে।'));
        }catch{
          const field=add(article,'input');field.readOnly=true;field.value=link;
          field.setAttribute('aria-label',t('Share link','分享链接','শেয়ার লিঙ্ক'));field.select();
        }
      });
      button(actions,t('Open in builder','在编辑器中打开','বিল্ডারে দেখুন'),()=>edit(r,k));
      const doctor=add(card,'article');
      add(doctor,'h2',t('Circuit Doctor','电路诊断','সার্কিট ডক্টর'));
      if(failed){
        const pins=Array.from({length:r.design.inputs},(_,j)=>String.fromCharCode(65+j)+'='+((k>>j)&1));
        add(doctor,'p',t('First mismatch','首次不匹配','প্রথম অমিল')+' · '+pins.join(' · '));
        add(doctor,'p',t('Expected','预期','প্রত্যাশিত')+' '+r.expected[k]+' / '+t('Actual','实际','প্রকৃত')+' '+r.outputs[k]);
      } else add(doctor,'p',t('All input combinations match the rule.','所有输入组合均符合规则。','সব ইনপুট নিয়মের সাথে মিলেছে।'));
      if(r.unusedGates.length)add(doctor,'p',t('Unused gates','未使用的门','অব্যবহৃত গেট')+' · '+r.unusedGates.map(id=>'G'+(id-r.design.inputs-1)).join(', '));
      if(candidate){
        add(doctor,'strong',failed?t('Replacement for this rule','规则替代方案','নিয়ম অনুযায়ী বিকল্প'):t('Equivalent alternative','等效方案','সমতুল্য বিকল্প'));
        add(doctor,'p',candidate.matched+'/'+candidate.total+' · NAND '+r.nandCount+' → '+candidate.nandCount+' · '+t('Depth','深度','গভীরতা')+' '+r.outputDepth+' → '+candidate.outputDepth);
        button(doctor,t('Load alternative in builder','在编辑器中载入方案','বিকল্পটি বিল্ডারে খুলুন'),()=>edit(candidate,k));
      }else add(doctor,'p',t('No smaller or shallower equivalent found in this search.','本次搜索未找到更小或更浅的等效方案。','এই অনুসন্ধানে আরও ছোট বা কম গভীর সমতুল্য নকশা মেলেনি।'));
      const info=add(card,'article');
      add(info,'h2',t('Circuit DNA','电路指纹','সার্কিট ডিএনএ'));
      add(info,'code',pass.dna);
      add(info,'p',t('SHA-256 of the ordered design. Changing gate order changes this fingerprint.','有序设计的 SHA-256。更改门顺序将改变指纹。','নকশার SHA-256। গেটের ক্রম বদলালে এটি বদলায়।'));
      add(info,'strong',t('Passport digest','护照摘要','পাসপোর্ট হ্যাশ'));
      add(info,'code',pass.digest);
      add(info,'p',t('Replay checks consistency only. Authorship, deployment and usage remain unknown.','重放仅检查一致性。作者、部署及使用情况未知。','শুধু সামঞ্জস্য যাচাই হয়। নির্মাতা, স্থাপনা ও ব্যবহার অজানা।'));
    }catch {
      if(ticket===version)note(t('Unable to reproduce this passport. Check the file, link or browser support.','无法复现。请检查文件、链接或浏览器支持。','যাচাই করা যায়নি। ফাইল, লিঙ্ক বা ব্রাউজার পরীক্ষা করুন।'));
    }
  }
  function route(){
    if(location.hash.startsWith('#passport?'))show('shared',location.hash);
    else if(location.hash==='#passport'&&latest)show('builder',latest);
  }
  window.addEventListener('tm-design',({detail})=>{
    latest={design:detail.design??detail,target:detail.target??document.getElementById('b-target')?.value};
    if(source==='builder'&&location.hash==='#passport')show('builder',latest);
  });
  window.addEventListener('hashchange',route);
  el('current').onclick=()=>{
    if(!latest)return;
    if(location.hash!=='#passport')location.hash='passport';
    else show('builder',latest);
  };
  el('pick').onclick=()=>el('file').click();
  el('file').onchange=()=>{
    const file=el('file').files[0];el('file').value='';
    if(file)show('file',file);
  };
  route();
}
