import {generateSamples,parseSamples,sampleCSV} from './parallel-core.js';

const pin=i=>String.fromCharCode(65+i);
const limit=10000;

// Edits stay in this dialog until the user applies them. Only validated,
// bounded row numbers reach the simulator, including after a file read.
export function mountEntry(dialog,t,download,onApply){
  const $=id=>dialog.querySelector('#pr-'+id);
  const title=t('Test data','测试数据','পরীক্ষার ডেটা');
  const manual=t('By hand','手动输入','নিজে লিখুন');
  const generate=t('Generate','生成数据','তৈরি করুন');
  const paste=t('Paste or file','粘贴或上传','পেস্ট বা ফাইল');
  const count=t('Rows','行数','সারি');
  const repeat=t('Repeat','重复次数','পুনরাবৃত্তি');
  const labels={manual,generate,import:paste};
  dialog.setAttribute('aria-labelledby','pr-entry-title');
  dialog.innerHTML=`
    <div class="pr-head"><h2 id="pr-entry-title">${title}</h2><button id="pr-close" aria-label="${t('Cancel','取消','বাতিল')}">×</button></div>
    <div class="pr-methods" role="group" aria-label="${title}">
      ${Object.entries(labels).map(([mode,label])=>`<button data-entry="${mode}">${label}</button>`).join('')}
    </div>
    <div class="pr-compose">
      <section data-panel="manual">
        <p>${t('Tap each pin to switch between 0 and 1.','点击引脚可切换 0 和 1。','০ ও ১ বদলাতে পিনে চাপুন।')}</p>
        <div id="pr-pins"></div>
        <div class="pr-append"><label>${repeat}<input id="pr-repeat" type="number" inputmode="numeric" min="1" max="10000" value="1"></label>
          <button id="pr-add-row">+ ${t('Add row','添加行','সারি যোগ করুন')}</button></div>
      </section>
      <section data-panel="generate" hidden>
        <label>${t('Pattern','模式','ধরন')}<select id="pr-pattern">
          <option value="cycle">${t('Cycle through all inputs','循环所有输入','সব ইনপুট ক্রমানুসারে')}</option>
          <option value="random">${t('Random inputs','随机输入','র‍্যান্ডম ইনপুট')}</option>
          <option value="single">${t('One pin high at a time','每次仅一个引脚为 1','একবারে একটি পিন ১')}</option>
          <option value="extremes">${t('Alternate all 0 and all 1','全 0 与全 1 交替','পরপর সব ০ ও সব ১')}</option>
        </select></label>
        <div class="pr-append"><label>${count}<input id="pr-amount" type="number" inputmode="numeric" min="1" max="10000" value="100"></label>
          <button id="pr-add-batch">+ ${t('Add batch','批量添加','একসাথে যোগ করুন')}</button></div>
      </section>
      <section data-panel="import" hidden>
        <p id="pr-instructions"></p>
        <input type="file" id="pr-file" accept=".csv,.tsv,.txt,.json" aria-label="${paste}">
        <button id="pr-example">${t('CSV template','CSV 模板','CSV টেমপ্লেট')}</button>
      </section>
    </div>
    <div class="pr-head pr-edit-rows"><label for="pr-paste">${t('Edit rows','编辑数据','সারি সম্পাদনা')}</label>
      <div class="pr-flex"><button id="pr-undo">${t('Undo','撤销','ফিরিয়ে আনুন')}</button>
      <button id="pr-clear">${t('Clear','清空','মুছুন')}</button></div>
    </div>
    <textarea id="pr-paste" rows="5" spellcheck="false" autocapitalize="off" aria-describedby="pr-file-error"></textarea>
    <p role="alert" id="pr-file-error"></p>
    <div class="pr-head pr-run"><span id="pr-row-count" role="status"></span>
      <button id="pr-use" class="pr-strong">${t('Run test','运行测试','পরীক্ষা চালান')}</button></div>
    <p class="pr-local-note">${t('Rows stay on this device. Repeats count each time.','数据仅保留在本机。重复行按次数计入。','ডেটা এই ডিভাইসেই থাকে। প্রতিটি পুনরাবৃত্তি আলাদা করে গণনা হয়।')}</p>`;
  const input=$('paste'),file=$('file'),error=$('file-error');
  let width,mask,previous,revision=0;
  const tooMany=t('Use 1 to 10,000 rows in total.','总行数应为 1 至 10,000。','মোট ১ থেকে ১০,০০০টি সারি দিন।');
  const badSize=t('Use a file or text up to 1 MiB.','文件或文本不能超过 1 MiB。','ফাইল বা লেখার আকার ১ MiB পর্যন্ত হতে পারে।');
  function problem(e){
    const prefix=e.line?t('Line ','第 ','লাইন ')+e.line+t(' · ',' 行 · ',' · '):'';
    error.textContent=prefix+(e.message==='size'?badSize:e.message==='rows'||e.message==='count'?tooMany:
      t('Use '+width+' binary values per row or a JSON list of row numbers from 0 to '+(2**width-1)+'.',
        '每行填写 '+width+' 个 0 或 1，或提供 0 到 '+(2**width-1)+' 的 JSON 行号列表。',
        'প্রতি সারিতে '+width+'টি বাইনারি মান বা ০ থেকে '+(2**width-1)+' পর্যন্ত সারি নম্বরের JSON তালিকা দিন।'));
  }
  function rows(){
    return input.value.trim()?parseSamples(input.value,width):[];
  }
  function preview(){
    error.textContent='';
    let n=0;
    try{n=rows().length}catch(e){n='—';problem(e)}
    $('row-count').textContent=count+' · '+n+' / 10,000';
    $('undo').disabled=previous===undefined;
    $('clear').disabled=!input.value;
  }
  function replace(value){
    previous=input.value;
    revision++;
    input.value=value;
    preview();
    input.scrollTop=input.scrollHeight;
  }
  function append(values){
    const existing=rows();
    if(existing.length+values.length>limit)throw Error('rows');
    replace(sampleCSV(existing.concat(values),width));
  }
  function add(manual){
    const amount=Number($(manual?'repeat':'amount').value);
    if(!Number.isInteger(amount)||amount<1||amount>limit){error.textContent=tooMany;return}
    try{
      append(manual?Array(amount).fill(mask):generateSamples(width,$('pattern').value,amount));
    }catch(e){problem(e)}
  }
  function mode(key){
    dialog.querySelectorAll('[data-entry]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.entry===key)));
    dialog.querySelectorAll('[data-panel]').forEach(s=>s.hidden=s.dataset.panel!==key);
  }
  dialog.querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>mode(b.dataset.entry));
  $('add-row').onclick=()=>add(true);
  $('add-batch').onclick=()=>add(false);
  $('close').onclick=()=>dialog.close();
  $('clear').onclick=()=>replace('');
  $('undo').onclick=()=>{
    if(previous===undefined)return;
    input.value=previous;previous=undefined;revision++;preview();
  };
  input.onbeforeinput=()=>{previous=input.value};
  input.oninput=()=>{revision++;preview()};
  $('example').onclick=()=>download('inputs.csv',input.placeholder,'text/csv');
  file.onchange=async()=>{
    const selected=file.files[0];
    if(!selected)return;
    const ticket=++revision;
    file.value='';
    try{
      if(selected.size>1048576)throw Error('size');
      const text=await selected.text();
      if(revision===ticket&&dialog.open)append(parseSamples(text,width));
    }catch(e){if(revision===ticket)problem(e)}
  };
  $('use').onclick=()=>{
    try{
      const result=rows();
      if(!result.length){error.textContent=t('Add at least one row first.','请先添加一行。','প্রথমে অন্তত একটি সারি যোগ করুন।');return}
      dialog.close();
      onApply(result);
    }catch(e){problem(e)}
  };
  dialog.addEventListener('close',()=>{revision++;previous=undefined;input.value='';file.value=''});
  return (key,inputs,existing)=>{
    revision++;width=inputs;mask=0;previous=undefined;
    $('pins').replaceChildren();
    for(let i=0;i<width;i++){
      const b=document.createElement('button');
      const paint=()=>{
        b.textContent=pin(i)+' · '+((mask>>i)&1);
        b.setAttribute('aria-pressed',String(!!(mask&(1<<i))));
      };
      b.onclick=()=>{mask^=1<<i;paint()};
      paint();$('pins').append(b);
    }
    $('repeat').value='1';$('amount').value='100';$('pattern').value='cycle';
    const header=Array.from({length:width},(_,i)=>pin(i)).join(',');
    input.placeholder=sampleCSV([0,1,1,2**width-1],width);
    $('instructions').textContent=t(
      'Paste spreadsheet cells, binary rows ('+header+'), or JSON row numbers below. A is bit 0. Files append rows. Use a Count column to repeat them.',
      '在下方粘贴表格、二进制行（'+header+'）或 JSON 行号。A 为最低位。上传文件会追加数据，Count 列可设置重复次数。',
      'নিচে শিটের সেল, বাইনারি সারি ('+header+') বা JSON সারি নম্বর পেস্ট করুন। A প্রথম বিট। ফাইলের সারি শেষে যোগ হবে। Count দিয়ে পুনরাবৃত্তি দিন।');
    input.value=existing?sampleCSV(existing,width):'';
    mode(key);preview();dialog.showModal();dialog.scrollTop=0;
  };
}
