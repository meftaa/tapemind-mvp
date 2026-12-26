// Pin values are stored in A–H order. A free pin follows each replay row.
const pin=i=>String.fromCharCode(65+i);

export function mountPins(root,t,apply,nextChange){
  const free=t('Free','自由','মুক্ত');
  const allLow=t('All 0','全 0','সব ০'),allHigh=t('All 1','全 1','সব ১');
  const label=t('Set inputs','设置输入','ইনপুট বাছুন');
  root.innerHTML=`
    <div class="pr-head">
      <h2 id="pr-pin-title">${label}</h2>
      <div class="mp-actions">
        <button data-fill="0">${allLow}</button><button data-fill="1">${allHigh}</button>
        <button data-fill="free">${t('Clear','清空','মুছুন')}</button>
      </div>
    </div>
    <p id="pr-pin-tip"></p>
    <div id="pr-bank" role="group" aria-labelledby="pr-pin-title"></div>
    <div class="mp-info">
      <div class="mp-state"><b id="pr-held"></b><span id="pr-combos"></span></div>
      <div class="mp-state"><b id="pr-result"></b><span id="pr-output-count"></span></div>
    </div>
    <div class="mp-line">
      <div><span id="pr-case-no"></span><div id="pr-bits"></div></div>
      <button id="pr-difference">${t('Next change','下一处变化','পরের পরিবর্তন')} ›</button>
    </div>`;
  const $=name=>root.querySelector('#pr-'+name);
  let current=[],max=8;
  const groups=Array.from({length:8},(_,i)=>{
    const group=document.createElement('div');
    group.setAttribute('role','group');
    group.setAttribute('aria-label',pin(i));
    const title=document.createElement('b');
    title.textContent=pin(i);
    group.append(title);
    for(const bit of [null,0,1]){
      const b=document.createElement('button');
      const name=bit===null?free:String(bit);
      b.type='button';
      b.textContent=bit===null?'–':name;
      b.dataset.bit=bit??'free';
      b.setAttribute('aria-label',pin(i)+' · '+name);
      b.title=pin(i)+' · '+name;
      b.onclick=()=>{
        if(i>=current.length&&bit===null)return;
        const values=Array.from({length:Math.max(current.length,i+1)},(_,k)=>current[k]??null);
        values[i]=bit;
        if(bit!==current[i])apply(values);
      };
      group.append(b);
    }
    $('bank').append(group);
    return group;
  });
  root.querySelectorAll('[data-fill]').forEach(b=>{
    b.onclick=()=>apply(b.dataset.fill==='free'?Array(current.length).fill(null):Array(max).fill(Number(b.dataset.fill)));
  });
  $('difference').onclick=nextChange;
  function update(values,maximum,report){
    current=values;
    max=maximum;
    const held=values.filter(v=>v!==null).length;
    const {total,afterOn,distinctTestInputs,changed}=report;
    const extra=max>values.length;
    $('pin-tip').textContent=t(
      'Choose 0 or 1 for each pin. – keeps its value from the current row.',
      '分别选择 0 或 1。– 保留当前行的输入值。',
      'প্রতি পিনে ০ বা ১ বাছুন। – রাখলে ওই সারির মূল মান থাকবে।')+(extra?' '+t(
      'Pins marked + extend the test copy.',
      '带 + 的引脚仅扩展测试副本。',
      '+ চিহ্নের পিন শুধু পরীক্ষার কপিতে যোগ হবে।'):'');
    groups.forEach((group,i)=>{
      group.hidden=i>=max;
      const pending=i>=current.length;
      group.classList.toggle('mp-extra',pending);
      group.classList.toggle('mp-active',!pending&&values[i]!==null);
      group.firstChild.textContent=pin(i)+(pending?'+':'');
      group.querySelectorAll('button').forEach(b=>{
        const bit=b.dataset.bit;
        b.disabled=pending&&bit==='free';
        b.setAttribute('aria-pressed',String(!pending&&String(values[i]??'free')===bit));
      });
    });
    $('held').textContent=t(held+' held · '+(values.length-held)+' free',
      '固定 '+held+' · 自由 '+(values.length-held),'স্থির '+held+' · মুক্ত '+(values.length-held));
    $('combos').textContent=t('Distinct test inputs','不同测试输入','আলাদা ইনপুট')+' · '+distinctTestInputs;
    $('result').textContent=t('Output changes','输出变化','আউটপুট বদলেছে')+' · '+changed+'/'+total;
    $('output-count').textContent=t('Test output','测试输出','ফলাফল')+' · 0 × '+(total-afterOn)+' / 1 × '+afterOn;
    $('difference').disabled=changed===0;
  }
  function showCase(row,pos){
    const from=row.signalsA.slice(2,2+current.length);
    const to=row.signalsB.slice(2,2+current.length);
    $('case-no').textContent=t('Case ','用例 ','সারি ')+(pos+1)+' · A–'+pin(current.length-1);
    $('bits').replaceChildren();
    const span=(text,changed=false)=>{
      const node=document.createElement('span');
      node.textContent=text;
      if(changed)node.className='mp-diff';
      $('bits').append(node);
    };
    span(from.join(''));span(' → ');
    to.forEach((v,i)=>span(v,v!==from[i]));
    span('  ·  '+t('Out','输出','ফল')+' '+row.a+'→'+row.b,row.changed);
  }
  return {update,showCase};
}
