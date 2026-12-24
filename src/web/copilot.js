import {snapshotText} from './snapshot-text.js';
import {directAnswer,relatedGuide,clarification} from './local-answers.js';
import {replyLanguage} from './circuit-context.js';
import {coordinate,lookup} from './coordination.js';
export function mount(root,locale){
 const t=(en,cn,bn)=>locale==='bn'?bn:locale==='zh'?cn:en;
 let design,radar,last,session,chatSession,chatVersion=0;
 const $=s=>root.querySelector(s);
 root.innerHTML=`<small>${locale==='bn'?'স্থানীয় / সহকারী':'LOCAL / COPILOT'}</small><h1>${t('Circuit copilot','电路助手','সার্কিট সহকারী')}</h1>
 <p>${t('Inspect the current Builder circuit, generate a logic gate or check a target truth table. The local classifier routes your request.','检查编辑器电路、生成逻辑门或验证目标真值表。请求由本地分类器分配。','বিল্ডারের বর্তমান সার্কিট বিশ্লেষণ করুন, লজিক গেট তৈরি করুন বা কাঙ্ক্ষিত সত্যক সারণি যাচাই করুন। স্থানীয় শ্রেণিবিন্যাস ব্যবস্থা অনুরোধ অনুযায়ী কাজ বেছে নেয়।')}</p>
 <article><form><label for="question">${t('What should we check?','需要检查什么？','কী পরীক্ষা করব?')}</label>
 <input id="question" maxlength="320" required autocomplete="off" placeholder="${t('Analyze my circuit','分析电路','আমার সার্কিট বিশ্লেষণ করুন')}">
 <div class="actions" id="examples"></div><p>${t('Build supports AND, NAND, OR, NOR, NOT, XOR and XNOR. For a test, enter output bits in ascending row order with input A changing first.','支持 AND、NAND、OR、NOR、NOT、XOR、XNOR。测试按行号升序输入输出位，输入 A 最先变化。','AND, NAND, OR, NOR, NOT, XOR ও XNOR তৈরি করা যায়। পরীক্ষার জন্য সারির ক্রমে আউটপুট বিট লিখুন। ইনপুট A সবার আগে বদলায়।')}</p>
 <button class="primary">${t('Run workflow','运行流程','কাজ শুরু করুন')}</button></form></article>
 <article aria-live="polite"><small id="mode"></small><h2 id="answer"></h2><ol></ol><pre></pre>
 <div class="actions"><button id="use" hidden>${t('Replace Builder circuit','替换编辑器电路','বিল্ডারের সার্কিট বদলান')}</button><button id="proof" hidden>${t('Download trace','下载记录','কাজের বিবরণ ডাউনলোড করুন')}</button></div></article>
 <article><h2>${t('On-device AI','设备端 AI','ডিভাইসের কৃত্রিম বুদ্ধিমত্তা')}</h2><p id="availability"></p>
 <label for="followup">${t('Ask about the current design','询问当前设计','বর্তমান নকশা নিয়ে প্রশ্ন করুন')}</label>
 <input id="followup" maxlength="500" placeholder="${t('How can I reduce the gate count?','如何减少门数？','গেটের সংখ্যা কীভাবে কমাব?')}">
 <div class="actions" id="chat-controls"><button id="ask-model" class="primary">${t('Ask Copilot','询问助手','সহকারীকে জিজ্ঞাসা করুন')}</button><button id="forget">${t('Clear chat','清除对话','কথোপকথন মুছুন')}</button></div>
 <div id="dialog" aria-live="polite"></div>
 <button id="explain" disabled>${t('Explain latest result','解释最新结果','সর্বশেষ ফল ব্যাখ্যা করুন')}</button><p id="generated"></p></article>`;
 let ai=null;
 const unavailable=t('No installed browser language model detected. Local classification and circuit analysis still run.','未检测到已安装的浏览器语言模型。仍可使用本地分类与电路分析。','ব্রাউজারে ইনস্টল করা ভাষা মডেল পাওয়া যায়নি। স্থানীয় শ্রেণিবিন্যাস ও সার্কিট বিশ্লেষণ চালু আছে।');
 $('#availability').textContent=unavailable;
 async function checkAI(){
   if(globalThis.LanguageModel && await globalThis.LanguageModel.availability()==='available'&&!ai){
     ai=globalThis.LanguageModel;
     $('#availability').textContent=t('Installed browser model. Explanations are advisory and cannot change the design.','使用浏览器内置模型。说明仅供参考，不会修改电路。','ব্রাউজারের মডেল চালু আছে। ব্যাখ্যা শুধু পরামর্শ, এটি নকশা বদলাতে পারে না।');
     $('#explain').disabled=false;
     $('#ask-model').disabled=false;
   }
 }
 checkAI().catch(()=>{});
 const local=document.createElement('button');
 local.textContent=t('Load SmolLM2 locally · about 160 MB','下载本地 SmolLM2 · 约 160 MB','ডিভাইসে SmolLM2 লোড করুন · প্রায় ১৬০ মেগাবাইট');
 $('#availability').after(local);
 const info=document.createElement('p');
 info.textContent=t('Optional download from Hugging Face. Prompts stay in this browser. This small English model may give incorrect answers. Use the verified table for decisions.','可从 Hugging Face 下载。问题保留在本机。小型英文模型可能答错，请以真值表为准。','Hugging Face থেকে ডাউনলোড ঐচ্ছিক। প্রশ্ন এই ব্রাউজারেই থাকে। ছোট ইংরেজি মডেলটি ভুল করতে পারে। সিদ্ধান্তের জন্য যাচাই করা সারণি ব্যবহার করুন।');
 local.after(info);
 local.onclick=async()=>{
   local.disabled=true;
   $('#availability').textContent=t('Loading model…','正在加载模型…','মডেল লোড হচ্ছে…');
   try{
     const {loadLocalModel}=await import('./local-model.js');
     const loaded=await loadLocalModel();
     resetChat();ai=loaded;
     $('#availability').textContent=t('SmolLM2 135M · local inference ready','SmolLM2 135M · 本地推理已就绪','SmolLM2 135M · স্থানীয়ভাবে উত্তর তৈরির জন্য প্রস্তুত');
     $('#explain').disabled=$('#ask-model').disabled=false;
     local.hidden=true;
   }catch{
     local.disabled=false;
     $('#availability').textContent=t('Model unavailable. Check storage, memory and network.','模型不可用，请检查存储、内存和网络。','মডেল পাওয়া যায়নি। খালি জায়গা, মেমরি ও নেটওয়ার্ক পরীক্ষা করুন।');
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
   const reply=document.createElement('pre');reply.textContent=t('Thinking…','思考中…','ভাবছি…');box.append(reply);
   $('#followup').value='';
   const lang=replyLanguage(question,document.documentElement.dataset.locale);
   const fallback=()=>(lang!=='bn'&&relatedGuide(question,lang))||lookup(question,lang==='zh',lang==='bn')||clarification(question,lang);
   try{
     const answer=lang!=='bn'&&directAnswer(question,lang);
     if(answer||!ai){reply.textContent=answer||fallback();return}
     if(!chatSession){
       const created=await ai.create({initialPrompts:[{role:'system',content:'You explain circuits and TapeMind. Builder wires NAND gates in 2D and 3D, checks truth tables and autosaves one browser draft. No external actions. Never request credentials. Use the supplied public circuit data. Distinguish truth table evidence from adoption. Answer concisely.'}]});
       if(v!==chatVersion){created.destroy();return}
       chatSession=created;
     }
     const result=await chatSession.prompt(JSON.stringify({design,last,radar,question,language:lang==='zh'?'Simplified Chinese':lang==='bn'?'Bengali':'English'}));
     if(v===chatVersion)reply.textContent=t('Unverified model text · ','未验证的模型输出 · ','মডেলের অযাচাইকৃত লেখা · ')+result;
   }catch{reply.textContent=fallback()}
   finally{
     button.disabled=false;
     if(chatVersion===v&&reply.isConnected){
       const copy=document.createElement('button');
       copy.textContent=t('Copy reply','复制回复','উত্তর কপি করুন');
       copy.onclick=async()=>{
         try{await navigator.clipboard.writeText(reply.textContent);copy.textContent=t('Copied','已复制','কপি হয়েছে')}
         catch{copy.textContent=t('Select text to copy','请手动复制','কপি করতে লেখা বাছুন')}
       };
       box.append(copy);
     }
   }
 };
 window.addEventListener('tm-summarize',async ({detail})=>{
   if(!ai)return detail.show(t('Load a local model in Copilot first.','请先在助手中加载本地模型。','আগে সহকারীতে স্থানীয় মডেল লোড করুন।'));
   let writer;
   try{
     const r=detail.snapshot;
     writer=await ai.create();
     const result=await writer.prompt('Briefly describe this read-only monitoring snapshot in '+(locale==='bn'?'Bengali':locale==='zh'?'Chinese':'English')+'. Do not give financial advice. '+r.indexed+' indexed, '+r.watched+' watched, '+r.changes+' changes. Factory sealed '+r.sealed+'. Implementation matches project pin '+r.factoryPinMatches+'.');
     detail.show('#'+r.block+t(' · Unverified AI summary · ',' · 未验证的 AI 摘要 · ',' · কৃত্রিম বুদ্ধিমত্তার অযাচাইকৃত সারাংশ · ')+result);
   }catch{detail.show(t('AI summary unavailable. Use the measured snapshot.','AI 摘要不可用，请查看实际快照。','সারাংশ পাওয়া যায়নি। পর্যবেক্ষণের তথ্য দেখুন।'))}
   finally{writer?.destroy()}
 });
 const tasks=locale==='bn'?['আমার সার্কিট বিশ্লেষণ করুন','তৈরি করুন XOR','যাচাই করুন 0110','সার্কিট সরল করুন','নেটওয়ার্কের অবস্থা']:locale==='zh'?['分析电路','生成 XOR','验证 0110','优化电路','网络状态']:['Analyze my circuit','Build XOR','Test 0110','Optimize my circuit','Network status'];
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
 window.addEventListener('tm-radar',e=>{radar=e.detail;if(radar?.changes)$('small').textContent=t('RADAR · CHANGES DETECTED','雷达 · 检测到变化','রাডার · পরিবর্তন ধরা পড়েছে')});
 $('form').onsubmit=async e=>{
   e.preventDefault();clear();
   const gen=generation;
   $('#answer').textContent=t('Running local jobs…','正在运行本地任务…','স্থানীয় কাজ চলছে…');
   try{
     const r=await coordinate($('#question').value.trim(),design,radar);
     if(gen!==generation)return;
     const answer=$('#answer');
     if(r.mode==='help'){answer.textContent=t('Choose a supported task above.','请选择上述支持的任务。','ওপরে দেওয়া কাজগুলো থেকে একটি বাছুন।');return}
     if(r.mode==='shape'){answer.textContent=t('Expected output bits: ','所需输出位数 ','প্রত্যাশিত আউটপুট বিটের সংখ্যা: ')+r.length;return}
     if(r.mode==='index'){
       answer.textContent=r.radar?t('Latest Radar observation','最近一次观察','রাডারের সর্বশেষ পর্যবেক্ষণ'):t('Run a scan in Radar first.','请先在雷达扫描。','আগে রাডারে অনুসন্ধান করুন।');
       $('pre').textContent=r.radar?snapshotText(r.radar,locale):'';return;
     }
     last=r;
     $('#mode').textContent=locale==='bn'?'শুধু স্থানীয় ব্যবহারের জন্য — টেপ আউট করা হয়নি':'LOCAL ONLY — NOT TAPED OUT';
     answer.textContent=r.mismatch===null?t('Analysis complete · no target supplied','分析完成 · 未提供目标','বিশ্লেষণ শেষ · লক্ষ্য দেওয়া হয়নি'):r.mismatch===-1?t('All target rows match','所有目标行均匹配','লক্ষ্যের সব সারি মিলেছে'):t('Mismatch at row ','不匹配的行号 ','অমিলের সারি ')+r.mismatch;
     for(const v of [
       t('Planner','规划','পরিকল্পনা')+' · '+(locale==='bn'?{inspect:'বিশ্লেষণ',build:'নির্মাণ',test:'যাচাই',improve:'সরলীকরণ'}[r.mode]:r.mode),
       t('Designer','设计','নকশা')+' · '+r.inputs+t(' inputs',' 个输入','টি ইনপুট')+' / '+r.gates+' NAND',
       t('Structure','结构','কাঠামো')+' · '+t('Depth ','深度 ','গভীরতা ')+r.stats.depth+' · '+r.stats.unused+t(' unused',' 个未使用','টি অব্যবহৃত'),
       t('Simulation','模拟','সিমুলেশন')+' · '+r.bits.length+t(' input combinations',' 组输入','টি ইনপুট বিন্যাস'),
       t('Optimizer','优化','সরলীকরণ')+' · '+r.gates+' → '+r.alternativeGates+' NAND',
       t('Equivalence','等价检查','সমতুল্যতা')+' · '+(r.equivalent?t('All rows match','全部匹配','সব সারি মিলেছে'):t('Different','有差异','অমিল')),
       t('Review','审核','পর্যালোচনা')+' · '+(r.permitted?t('Local export only','仅本地导出','শুধু স্থানীয়ভাবে রপ্তানি'):t('Design blocked','设计已阻止','নকশা আটকে দেওয়া হয়েছে')),
       t('Evidence','证据','প্রমাণ')+' · SHA-256 '+r.hash
     ]){
       const li=document.createElement('li');li.textContent=v;$('ol').append(li);
     }
     $('pre').textContent=t('Actual   ','实际 ','প্রাপ্ত   ')+r.bits+(r.target?'\n'+t('Expected ','预期 ','প্রত্যাশিত ')+r.target:'');
     $('#use').hidden=!r.permitted||!['improve','build'].includes(r.mode);
     $('#proof').hidden=false;
   }catch{$('#answer').textContent=t('Open Builder and finish a valid design first.','请先在编辑器完成有效的设计。','আগে বিল্ডারে একটি বৈধ নকশা সম্পূর্ণ করুন।')}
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
   if(!last){el.textContent=t('Run a workflow first.','请先运行流程。','আগে একটি কাজ চালান।');return}
   $('#explain').disabled=true;
   try{
     session=await ai.create();
     const text=await session.prompt('Explain this NAND analysis briefly in '+(locale==='bn'?'Bengali':locale==='zh'?'Simplified Chinese':'English')+'. Distinguish simulation from verification. Do not suggest a payment. '+JSON.stringify(last));
     if(gen===generation)el.textContent=t('Unverified model text · ','未验证的模型输出 · ','মডেলের অযাচাইকৃত লেখা · ')+text;
   }catch{el.textContent=unavailable}
   finally{session?.destroy();$('#explain').disabled=false}
 };
}
