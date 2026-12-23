import {batch,reference,shareFragment} from './passport-core.js';

export function mountDevelopers(root,t) {
  root.innerHTML=`<small>TAPEMIND / SDK</small>
    <h1>${t('Developer tools','开发工具','ডেভেলপার টুলস')}</h1>
    <p><a href="https://github.com/meftaa/tapemind-mvp/tree/main/sdk" target="_blank" rel="noopener noreferrer">${t('JavaScript and Python SDK guide','JavaScript 和 Python SDK 指南','JavaScript ও Python SDK নির্দেশিকা')} ↗</a></p>
    <article><h2>${t('Batch verification','批量验证','একসাথে যাচাই')}</h2>
    <p>${t('Enter 1–100 local designs. Every input combination will be checked in this browser.','输入 1–100 个本地设计。浏览器将穷举验证。','১–১০০টি নকশা দিন। ব্রাউজারে সকল ইনপুট পরীক্ষা করা হবে।')}</p>
    <label for="dev-json">JSON · LOCAL ONLY — NOT TAPED OUT</label>
    <textarea id="dev-json" rows="6" spellcheck="false" maxlength="100000"></textarea>
    <div class="dev-row"><button class="primary" id="dev-run">${t('Run batch','运行批次','যাচাই করুন')}</button>
    <button id="dev-examples">${t('Load 51 examples','载入 51 个示例','৫১টি উদাহরণ নিন')}</button>
    <button id="dev-save" disabled>${t('Export results','导出结果','ফলাফল ডাউনলোড')}</button></div>
    <p id="dev-note" role="status"></p><div id="dev-results"></div></article>
    <article><h2>${t('Read-only API playground','只读 API 试验台','শুধু পড়ার API পরীক্ষা')}</h2>
    <p>${t('Run a sandbox request on this site. Only the two numbers are sent.','本站的沙箱请求仅发送两个数值。','এই সাইটে স্যান্ডবক্স অনুরোধে শুধু দুটি সংখ্যা পাঠানো হয়।')}</p>
    <div class="dev-row"><label>${t('Amount','金额','পরিমাণ')} <input id="dev-amount" type="number" min="0" max="15" value="8"></label>
    <label>${t('Cap','上限','সীমা')} <input id="dev-cap" type="number" min="0" max="15" value="10"></label>
    <button id="dev-get">GET /api/os/eval-spend-cap</button></div><pre id="dev-response" aria-live="polite"></pre></article>
    <article><h2>GitHub Actions</h2>
    <p>${t('Example job for a checkout containing the SDK. The CLI exits nonzero for mismatches or errors.','适用于包含 SDK 的仓库。发现不匹配或错误将返回非零退出码。','SDK সহ প্রকল্পের উদাহরণ। অমিল বা ত্রুটিতে CLI শূন্যের বেশি কোড দেয়।')}</p>
    <pre>name: Circuit checks
on: [push, pull_request]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node sdk/cli.mjs batch sdk/examples.json</pre></article>`;
  const get=id=>root.querySelector('#dev-'+id);
  const input=get('json'),results=get('results'),note=get('note');
  let items,epoch=0;
  function reset(){
    epoch++;
    items=null;get('save').disabled=true;
    results.replaceChildren();note.textContent='';
  }
  const fill=rows=>{reset();input.value='[\n'+rows.map(x=>'  '+JSON.stringify(x)).join(',\n')+'\n]'};
  fill(['NAND','AND'].map(target=>({design:{inputs:2,gates:[[2,3]]},target})));
  input.oninput=reset;
  get('examples').onclick=()=>{
    const examples=[];
    for(const target of ['AND','OR','XOR','NOR','NAND','XNOR','NOT','MAJ','CAP']){
      for(const inputs of ({NOT:[1],MAJ:[3],CAP:[8]})[target]??[1,2,3,4,5,6,7,8])
        examples.push({design:reference(inputs,target),target});
    }
    fill(examples);
  };
  get('run').onclick=async()=>{
    reset();
    const ticket=epoch;
    try{
      const rows=await batch(JSON.parse(input.value));
      if(ticket!==epoch)return;
      items=rows;
      note.textContent=['MATCH','MISMATCH','ERROR'].map(s=>s+' '+rows.filter(r=>r.status===s).length).join(' · ');
      rows.forEach(({status,passport},index)=>{
        const row=document.createElement(passport?'a':'span');
        row.textContent=(index+1)+'. '+status;
        if(passport){
          row.textContent+=' · '+passport.target+' · '+passport.matched+'/'+passport.total+' ↗';
          row.href=shareFragment(passport);
        }
        results.append(row);
      });
      get('save').disabled=false;
    }catch{note.textContent=t('Provide a JSON array of 1–100 requests.','请输入 1–100 个请求的 JSON 数组。','১–১০০টি অনুরোধের JSON অ্যারে দিন।')}
  };
  get('save').onclick=()=>{
    if(!items)return;
    const a=document.createElement('a');
    a.download='circuit-results.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  get('get').onclick=async()=>{
    const button=get('get'),out=get('response');
    const [amount,cap]=['amount','cap'].map(id=>get(id).valueAsNumber);
    if(![amount,cap].every(n=>Number.isInteger(n)&&n>=0&&n<=15)){
      out.textContent=t('Use integers from 0 to 15.','请使用 0 到 15 的整数。','০ থেকে ১৫ পূর্ণসংখ্যা দিন।');return;
    }
    const path='/api/os/eval-spend-cap?amount='+amount+'&cap='+cap;
    button.disabled=true;out.textContent=path+' …';
    try{
      const res=await fetch(path,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
      out.textContent=path+'\nHTTP '+res.status+'\n'+JSON.stringify(await res.json(),null,2);
    }catch{out.textContent=path+'\n'+t('API unavailable.','接口不可用。','API উপলভ্য নয়।')}
    finally{button.disabled=false}
  };
}
