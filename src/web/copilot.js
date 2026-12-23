import {studioHelp} from './studio-help.js';
import {coordinate,lookup} from './coordination.js';
export function mount(root,zh){
 const t=(en,cn)=>zh?cn:en;
 let design,radar,last,session,chatSession,chatVersion=0;
 const $=s=>root.querySelector(s);
 root.innerHTML=`<small>LOCAL / COPILOT</small><h1>${t('Circuit copilot','电路助手')}</h1>
 <p>${t('Inspect the current Builder circuit, generate a logic gate or check a target truth table. The local classifier routes your request.','检查编辑器电路、生成逻辑门或验证目标真值表。请求由本地分类器分配。')}</p>
 <article><form><label for="question">${t('What should we check?','需要检查什么？')}</label>
 <input id="question" maxlength="320" required autocomplete="off" placeholder="${t('Analyze my circuit','分析电路')}">
 <div class="actions" id="examples"></div><p>${t('Build supports AND, NAND, OR, NOR, NOT, XOR and XNOR. For a test, enter output bits in ascending row order with input A changing first.','支持 AND、NAND、OR、NOR、NOT、XOR、XNOR。测试按行号升序输入输出位，输入 A 最先变化。')}</p>
 <button class="primary">${t('Run workflow','运行流程')}</button></form></article>
 <article aria-live="polite"><small id="mode"></small><h2 id="answer"></h2><ol></ol><pre></pre>
 <div class="actions"><button id="use" hidden>${t('Replace Builder circuit','替换编辑器电路')}</button><button id="proof" hidden>${t('Download trace','下载记录')}</button></div></article>
 <article><h2>${t('On-device AI','设备端 AI')}</h2><p id="availability"></p>
 <label for="followup">${t('Ask about the current design','询问当前设计')}</label>
 <input id="followup" maxlength="500" placeholder="${t('How can I reduce the gate count?','如何减少门数？')}">
 <div class="actions" id="chat-controls"><button id="ask-model" class="primary">${t('Ask Copilot','询问助手')}</button><button id="forget">${t('Clear chat','清除对话')}</button></div>
 <div id="dialog" aria-live="polite"></div>
 <button id="explain" disabled>${t('Explain latest result','解释最新结果')}</button><p id="generated"></p></article>`;
 let ai=null;
 const unavailable=t('No installed browser language model detected. Local classification and circuit analysis still run.','未检测到已安装的浏览器语言模型。仍可使用本地分类与电路分析。');
 $('#availability').textContent=unavailable;
 async function checkAI(){
   if(globalThis.LanguageModel && await globalThis.LanguageModel.availability()==='available'&&!ai){
     ai=globalThis.LanguageModel;
     $('#availability').textContent=t('Installed browser model. Explanations are advisory and cannot change the design.','使用浏览器内置模型。说明仅供参考，不会修改电路。');
     $('#explain').disabled=false;
     $('#ask-model').disabled=false;
   }
 }
 checkAI().catch(()=>{});
 const local=document.createElement('button');
 local.textContent=t('Load SmolLM2 locally · about 160 MB','下载本地 SmolLM2 · 约 160 MB');
 $('#availability').after(local);
 const info=document.createElement('p');
 info.textContent=t('Optional download from Hugging Face. Prompts stay in this browser. This small English model may give incorrect answers. Use the verified table for decisions.','可从 Hugging Face 下载。问题保留在本机。小型英文模型可能答错，请以真值表为准。');
 local.after(info);
 local.onclick=async()=>{
   local.disabled=true;
   $('#availability').textContent=t('Loading model…','正在加载模型…');
   try{
     const {loadLocalModel}=await import('./local-model.js');
     const loaded=await loadLocalModel();
     resetChat();ai=loaded;
     $('#availability').textContent=t('SmolLM2 135M · local inference ready','SmolLM2 135M · 本地推理已就绪');
     $('#explain').disabled=$('#ask-model').disabled=false;
     local.hidden=true;
   }catch{
     local.disabled=false;
     $('#availability').textContent=t('Model unavailable. Check storage, memory and network.','模型不可用，请检查存储、内存和网络。');
   }
 };
 function resetChat(){
   chatVersion++;chatSession?.destroy();chatSession=null;
   $('#dialog').replaceChildren();
   $('#followup').value='';
 }
 $('#forget').onclick=resetChat;
 $('#ask-model').onclick=async()=>{
   const question=$('#followup').value.trim();
   if(!question||!design)return;
   const v=chatVersion,button=$('#ask-model');
   button.disabled=true;
   const box=$('#dialog');
   const line=document.createElement('p');
   line.textContent=question;box.append(line);
   const reply=document.createElement('pre');reply.textContent=t('Thinking…','思考中…');box.append(reply);
   $('#followup').value='';
   try{
     const facts=studioHelp(question,document.documentElement.dataset.locale) ?? lookup(question,zh);
     if(!ai&&facts){reply.textContent=facts;return}
     if(!ai){reply.textContent=t('Ask about a named gate or load the on-device model for open questions.','可查询逻辑门，或加载本地模型进行开放问答。');return}
     if(!chatSession){
       const created=await ai.create({initialPrompts:[{role:'system',content:'You explain circuits and TapeMind. Builder wires NAND gates in 2D and 3D, checks truth tables and autosaves one browser draft. No external actions. Never request credentials. Use the supplied public circuit data. Distinguish truth table evidence from adoption. Answer concisely.'}]});
       if(v!==chatVersion){created.destroy();return}
       chatSession=created;
     }
     const result=await chatSession.prompt(JSON.stringify({design,last,radar,question,language:zh?'Simplified Chinese':document.documentElement.dataset.locale==='bn'?'Bengali':'English'}));
     if(v===chatVersion)reply.textContent=t('Unverified model text · ','未验证的模型输出 · ')+result;
   }catch{reply.textContent=t('Model unavailable or context full. Clear chat to restart.','模型不可用或上下文已满。请清除对话。')}
   finally{
     button.disabled=false;
     if(chatVersion===v&&reply.isConnected){
       const copy=document.createElement('button');
       copy.textContent=t('Copy reply','复制回复');
       copy.onclick=async()=>{
         try{await navigator.clipboard.writeText(reply.textContent);copy.textContent=t('Copied','已复制')}
         catch{copy.textContent=t('Select text to copy','请手动复制')}
       };
       box.append(copy);
     }
   }
 };
 window.addEventListener('tm-summarize',async ({detail})=>{
   if(!ai)return detail.show(t('Load a local model in Copilot first.','请先在助手中加载本地模型。'));
   let writer;
   try{
     const r=detail.snapshot;
     writer=await ai.create();
     const result=await writer.prompt('Briefly describe this read-only monitoring snapshot in '+(zh?'Chinese':'English')+'. Do not give financial advice. '+r.indexed+' indexed, '+r.watched+' watched, '+r.changes+' changes. Factory sealed '+r.sealed+'. Implementation matches project pin '+r.factoryPinMatches+'.');
     detail.show('#'+r.block+t(' · Unverified AI summary · ',' · 未验证的 AI 摘要 · ')+result);
   }catch{detail.show(t('AI summary unavailable. Use the measured snapshot.','AI 摘要不可用，请查看实际快照。'))}
   finally{writer?.destroy()}
 });
 const tasks=zh?['分析电路','生成 XOR','验证 0110','优化电路','网络状态']:['Analyze my circuit','Build XOR','Test 0110','Optimize my circuit','Network status'];
 for(const q of tasks){
   const b=document.createElement('button');b.type='button';b.textContent=q;
   b.onclick=()=>{$('#question').value=q;$('form').requestSubmit()};
   $('#examples').append(b);
 }
 let generation=0;
 function clear(){
   generation++;last=null;
   $('#proof').hidden=$('#use').hidden=true;
   for(const el of root.querySelectorAll('ol,pre,#generated,#answer,#mode'))el.replaceChildren();
 }
 window.addEventListener('tm-design',e=>{if(JSON.stringify(design)!==JSON.stringify(e.detail)){design=structuredClone(e.detail);clear();resetChat()}});
 window.addEventListener('tm-radar',e=>{radar=e.detail;if(radar?.changes)$('small').textContent=t('RADAR · CHANGES DETECTED','雷达 · 检测到变化')});
 $('form').onsubmit=async e=>{
   e.preventDefault();clear();
   const gen=generation;
   $('#answer').textContent=t('Running local jobs…','正在运行本地任务…');
   try{
     const r=await coordinate($('#question').value.trim(),design,radar);
     if(gen!==generation)return;
     const answer=$('#answer');
     if(r.mode==='help'){answer.textContent=t('Choose a supported task above.','请选择上述支持的任务。');return}
     if(r.mode==='shape'){answer.textContent=t('Expected output bits: ','所需输出位数 ')+r.length;return}
     if(r.mode==='index'){
       answer.textContent=r.radar?t('Latest Radar observation','最近一次观察'):t('Run a scan in Radar first.','请先在雷达扫描。');
       $('pre').textContent=r.radar?JSON.stringify(r.radar,null,2):'';return;
     }
     last=r;
     $('#mode').textContent='LOCAL ONLY — NOT TAPED OUT';
     answer.textContent=r.mismatch===null?t('Analysis complete · no target supplied','分析完成 · 未提供目标'):r.mismatch===-1?t('All target rows match','所有目标行均匹配'):t('Mismatch at row ','不匹配的行号 ')+r.mismatch;
     for(const v of [
       t('Planner','规划')+' · '+r.mode,
       t('Designer','设计')+' · '+r.inputs+t(' inputs',' 个输入')+' / '+r.gates+' NAND',
       t('Structure','结构')+' · '+t('Depth ','深度 ')+r.stats.depth+' · '+r.stats.unused+t(' unused',' 个未使用'),
       t('Simulation','模拟')+' · '+r.bits.length+t(' input combinations',' 组输入'),
       t('Optimizer','优化')+' · '+r.gates+' → '+r.alternativeGates+' NAND',
       t('Equivalence','等价检查')+' · '+(r.equivalent?t('All rows match','全部匹配'):t('Different','有差异')),
       t('Review','审核')+' · '+(r.permitted?t('Local export only','仅本地导出'):t('Design blocked','设计已阻止')),
       t('Evidence','证据')+' · SHA-256 '+r.hash
     ]){
       const li=document.createElement('li');li.textContent=v;$('ol').append(li);
     }
     $('pre').textContent=t('Actual   ','实际 ')+r.bits+(r.target?'\n'+t('Expected ','预期 ')+r.target:'');
     $('#use').hidden=!r.permitted||!['improve','build'].includes(r.mode);
     $('#proof').hidden=false;
   }catch{$('#answer').textContent=t('Open Builder and finish a valid design first.','请先在编辑器完成有效的设计。')}
 };
 $('#use').onclick=()=>{if(last?.permitted)window.dispatchEvent(new CustomEvent('tm-load',{detail:structuredClone(last.candidate)}))};
 $('#proof').onclick=()=>{
   if(!last)return;
   const a=document.createElement('a');a.download='circuit-trace.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify({scope:'LOCAL ONLY — NOT TAPED OUT',...last},null,2)],{type:'application/json'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 $('#explain').onclick=async()=>{
   const gen=generation,el=$('#generated');
   if(!last){el.textContent=t('Run a workflow first.','请先运行流程。');return}
   $('#explain').disabled=true;
   try{
     session=await ai.create();
     const text=await session.prompt('Explain this NAND analysis briefly in '+(zh?'Simplified Chinese':'English')+'. Distinguish simulation from verification. Do not suggest a payment. '+JSON.stringify(last));
     if(gen===generation)el.textContent=t('Unverified model text · ','未验证的模型输出 · ')+text;
   }catch{el.textContent=unavailable}
   finally{session?.destroy();$('#explain').disabled=false}
 };
}
