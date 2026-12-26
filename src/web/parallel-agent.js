// Caller supplies the reviewChip result plus inputs, gateCount, scenario and
// sampled. All numeric claims come from the simulator, never from the model.
import {suggest} from './suggest.js';
import {reviewChip} from './parallel-core.js';

const pin=i=>String.fromCharCode(65+i);
const name=i=>'G'+(i+1);
const locale=language=>(en,zh,bn)=>language==='zh'?zh:language==='bn'?bn:en;
const privateText=/(?:https?|postgres(?:ql)?):|[\w.+-]+@[\w.-]+|[a-z0-9_-]{30,}|password|passphrase|private.key|seed.phrase|api[_ -]?key|access.token|client.secret|authorization\s*:|bearer\s+|-----BEGIN|密码|密钥|私钥|助记词|পাসওয়ার্ড|গোপন কী|টোকেন/i;

// A bare assignment filters the baseline rows. An explicit what-if changes
// only those pins for a temporary rerun of the same observations.
function whatIf(s,q,t){
  if(s.scenario.type!=='multi'||!s.design||!/(?:\bwhat\s+if\b|如果|假如|যদি)/i.test(q)||!/\b[a-z]\s*=/i.test(q))return null;
  const values=s.scenario.values.slice();
  const seen=new Map();
  const normalized=q.replaceAll('০','0').replaceAll('১','1');
  for(const match of normalized.matchAll(/\b([a-z])\s*=\s*([01])?([\w.]*)/gi)){
    const [,letter,bit,suffix]=match;
    const id=letter.toUpperCase().charCodeAt(0)-65;
    if(id>=values.length||!bit||suffix&&suffix!=='.'||seen.has(id)&&seen.get(id)!==bit){
      return {text:t('Set each pin from A to '+pin(values.length-1)+' to either 0 or 1 once.',
        '请将 A 至 '+pin(values.length-1)+' 的每个输入设为 0 或 1，每个只设一次。',
        'A থেকে '+pin(values.length-1)+' পর্যন্ত প্রতিটি পিন একবার ০ বা ১ বাছুন।')};
    }
    seen.set(id,bit);
    values[id]=Number(bit);
  }
  const scenario={type:'multi',values};
  const report=reviewChip({design:s.design},scenario,s.rows.map(r=>r.k));
  const different=report.rows.filter((r,i)=>r.b!==s.rows[i].b).length;
  const held=values.flatMap((bit,i)=>bit===null?[]:[pin(i)+'='+bit]).join(', ');
  const high=report.afterOn+'/'+report.total;
  const baseline=report.changed+'/'+report.total;
  const current=different+'/'+report.total;
  const text=t('Preview ('+held+'). High output in '+high+' cases. Differences from the current test '+current+', from the original '+baseline+'.',
    '预览（'+held+'）。高电平输出 '+high+'，与当前测试不同 '+current+'，与原始结果不同 '+baseline+'。',
    'প্রিভিউ ('+held+')। আউটপুট ১ হয়েছে '+high+' সারিতে। বর্তমান পরীক্ষার সঙ্গে অমিল '+current+' এবং মূলের সঙ্গে অমিল '+baseline+'।');
  return {text,summary:{...s,...report,scenario}};
}

// Follow one changed input of each changed NAND back to the override.
// Two different designs have no shared gate numbering.
function traceCase(s,t){
  const {position,rows,design,scenario,inputs}=s;
  const row=rows[position],base=inputs+2;
  let header=t('Case ','用例 ','সারি ')+(position+1)+' · '+Array.from({length:inputs},(_,i)=>pin(i)+'='+((row.k>>i)&1)).join(', ')+
    '\n'+t('Output','输出','আউটপুট')+' '+row.a+' → '+row.b+'. ';
  if(scenario.type==='compare'){
    const last=(d,signals)=>{
      const [a,b]=d.gates.at(-1);
      return 'G'+d.gates.length+' = NAND('+signals[a]+', '+signals[b]+') = '+signals.at(-1);
    };
    return header+'\n'+t('Original','原始','মূল')+' · '+last(design,row.signalsA)+'\n'+
      t('Other design','另一设计','অন্য নকশা')+' · '+last(scenario.design,row.signalsB);
  }
  const multi=scenario.type==='multi';
  if(multi){
    const moves=scenario.values.flatMap((v,i)=>v===null?[]:[pin(i)+' '+((row.k>>i)&1)+'→'+v]);
    if(moves.length)header+='\n'+t('Held pins','固定引脚','স্থির পিন')+' · '+moves.join(', ')+'. ';
    else return header+t('All pins follow the original input.','所有引脚保持原值。','সব পিনে মূল ইনপুটের মান আছে।');
  }
  const source=multi?null:(scenario.type==='gate'?base:2)+scenario.index;
  const changed=i=>row.signalsA[i]!==row.signalsB[i];
  if(multi?row.k===row.altK:!changed(source))return header+t('The override already matches this case.','设置值与该用例中的信号相同。','এই সারিতে সংকেতের মান আগেই একই ছিল।');
  if(multi&&!row.changed)return header+t('The combined changes leave the output unchanged for this row.',
    '这些引脚一起变化时，此行输出保持不变。','এই সারিতে পিনগুলো একসঙ্গে বদলালেও আউটপুট একই থাকে।');
  if(!row.changed)return header+t('The changed signal does not affect the final output for this input.',
    '在此输入下，信号变化未影响最终输出。','এই ইনপুটে সংকেত বদলালেও শেষ আউটপুট একই থাকে।');
  let wire=row.signalsA.length-1;
  const path=[];
  while(wire!==undefined){
    path.push((wire<base?pin(wire-2):name(wire-base))+' ('+row.signalsA[wire]+'→'+row.signalsB[wire]+')');
    if(wire===source||wire<base)break;
    wire=design.gates[wire-base].find(changed);
  }
  return header+'\n'+t('One changed path','一条变化路径','পরিবর্তনের একটি পথ')+' · '+path.reverse().join(' → ');
}

function diagnosis(s,q,t){
  if(s.design&&s.rows[s.position]&&/trace (this|the|current|selected)|追踪当前|এই সারির পথ/i.test(q))return traceCase(s,t);
  const {total,changed,rises,falls,beforeOn,afterOn,depth,unused,sensitivity,totalCases,
    expectedDefined,matches,alternativeMatches,inputs,gateCount,scenario}=s;
  const fraction=changed+'/'+total;
  const scenarioName=scenario.type==='multi'?
    (scenario.values.flatMap((v,i)=>v===null?[]:[pin(i)+'='+v]).join(', ')||t('no pins held','无固定引脚','কোনো পিন স্থির নয়')):
    scenario.type==='compare'?t('the other design','另一款设计','অন্য নকশা'):
    scenario.type==='flip'?t('flipping '+pin(scenario.index),'翻转 '+pin(scenario.index),pin(scenario.index)+' বদলালে'):
    (scenario.type==='pin'?pin:name)(scenario.index)+' = '+scenario.value;
  const evidence=s.sampled?t('replayed rows','回放记录','রিপ্লের সারি'):t('input combinations','输入组合','ইনপুট সমন্বয়');
  const impact=t(
    'Scenario ('+scenarioName+') changes the output in '+fraction+' '+evidence+' ('+rises+' low to high, '+falls+' high to low).',
    '模拟「'+scenarioName+'」后，'+fraction+' 条'+evidence+'的输出发生变化（低变高 '+rises+' 条，高变低 '+falls+' 条）。',
    'পরীক্ষা ('+scenarioName+') অনুযায়ী '+fraction+' '+evidence+' বদলেছে। '+rises+' বার আউটপুট বেড়েছে, '+falls+' বার কমেছে।');
  if(scenario.type==='multi'&&s.releaseChanges&&/release|unpin|free a pin|解除|释放|ছেড়ে|মুক্ত/i.test(q)){
    const effects=s.releaseChanges.flatMap((v,i)=>v===null?[]:[pin(i)+' · '+v+'/'+total]);
    return effects.length?t('Output changes when each pin is released on its own','逐个解除固定时输出变化的行数','অন্য পিন স্থির রেখে একটি করে পিন ছাড়লে আউটপুট বদলায়')+'\n'+effects.join('   '):impact;
  }
  const highest=Math.max(...sensitivity);
  const strongest=sensitivity.flatMap((v,i)=>v===highest?[pin(i)]:[]).join(', ');
  const specific=q.match(/(?:\b(?:input|pin)\s*|输入\s*|ইনপুট\s*)([a-h])\b/i);
  const idx=specific?specific[1].toUpperCase().charCodeAt(0)-65:-1;
  const influence=idx>=inputs?t('This design has '+inputs+' inputs, A through '+pin(inputs-1)+'.','此设计有 '+inputs+' 个输入，从 A 到 '+pin(inputs-1)+'。','এই নকশায় A থেকে '+pin(inputs-1)+' পর্যন্ত '+inputs+'টি ইনপুট আছে।'):
    idx>=0?t(
      'Flipping '+pin(idx)+' changes the baseline output for '+sensitivity[idx]+'/'+totalCases+' possible inputs.',
      '翻转 '+pin(idx)+' 会改变原电路 '+sensitivity[idx]+'/'+totalCases+' 种输入组合的输出。',
      pin(idx)+' বদলালে মূল সার্কিটের '+sensitivity[idx]+'/'+totalCases+'টি সম্ভাব্য ইনপুটে আউটপুট বদলায়।'):
    highest?t(
      'Most sensitive inputs ('+strongest+'). Flipping any one changes the baseline output in '+highest+'/'+totalCases+' truth-table rows.',
      '最敏感的输入为 '+strongest+'。单独翻转其中任一个，原电路真值表中 '+highest+'/'+totalCases+' 行的输出会改变。',
      'সবচেয়ে সংবেদনশীল ইনপুট '+strongest+'। একটি বদলালে মূল সার্কিটের সত্যক সারণির '+highest+'/'+totalCases+'টি সারিতে আউটপুট বদলায়।'):
      t('The baseline output is constant across all inputs.','原电路在所有输入下的输出都相同。','সব ইনপুটে মূল আউটপুট একই থাকে।');
  const timing=t(
    'The output path spans '+depth+' NAND levels. Predicting speed, glitches or power needs physical gate and load data.',
    '输出路径有 '+depth+' 级与非门。预测速度、毛刺或功耗需要实际门电路和负载数据。',
    'আউটপুট পথে '+depth+'টি NAND স্তর আছে। গতি, গ্লিচ বা বিদ্যুৎ খরচের জন্য বাস্তব গেট ও লোডের তথ্য দরকার।');
  let target=expectedDefined?t(
    'Against the original target, the baseline matches '+matches+'/'+totalCases+' cases and the scenario matches '+alternativeMatches+'/'+totalCases+'.',
    '与原目标相比，原电路符合 '+matches+'/'+totalCases+' 种情况，新情景符合 '+alternativeMatches+'/'+totalCases+' 种。',
    'মূল লক্ষ্য অনুযায়ী আসল সার্কিটে '+matches+'/'+totalCases+'টি এবং পরিবর্তিত অবস্থায় '+alternativeMatches+'/'+totalCases+'টি ফল মেলে।'):
    t('Choose a target rule to test correctness.','请选择目标规则后再验证正确性。','সঠিকতা যাচাই করতে লক্ষ্য নির্ধারণ করুন।');
  if(s.firstMismatch){
    const {k,expected,actual}=s.firstMismatch;
    const pins=Array.from({length:inputs},(_,i)=>pin(i)+'='+((k>>i)&1)).join(', ');
    target+=' '+t('Test '+pins+' in Builder. Expected '+expected+', got '+actual+'.',
      '在编辑器中测试 '+pins+'。预期 '+expected+'，实际 '+actual+'。',
      'বিল্ডারে '+pins+' পরীক্ষা করুন। প্রত্যাশিত আউটপুট '+expected+', পাওয়া গেছে '+actual+'।');
  }
  const optimization=unused.length?t(
    'These gates have no path to the output ('+unused.map(name).join(', ')+'). Remove them in a copy and compare every row.',
    '这些门没有连接到输出的路径（'+unused.map(name).join('、')+'）。在副本中移除它们，然后比较所有行。',
    'এই গেটগুলো থেকে আউটপুটে কোনো পথ নেই ('+unused.map(name).join(', ')+')। একটি কপিতে এগুলো সরিয়ে সব সারি তুলনা করুন।'):
    t('All '+gateCount+' gates feed the output. Test a smaller equivalent design before replacing any gates.',
      '全部 '+gateCount+' 个门都连接到输出路径。替换前先测试更小的等效设计。',
      'সব '+gateCount+'টি গেট আউটপুট পথে আছে। গেট বদলানোর আগে ছোট নকশার সব ফল মিলিয়ে দেখুন।');
  // Exact row probes use the same little-endian pin order as the builder.
  const queryBits=[...q.matchAll(/\b([a-h])\s*=\s*([01])\b/gi)];
  const gate=q.match(/\bG(\d{1,3})\b/i);
  if(queryBits.length||gate){
    const bits=new Map();
    for(const [,letter,value] of queryBits){
      const id=letter.toUpperCase().charCodeAt(0)-65;
      if(id>=inputs||bits.has(id)&&bits.get(id)!==Number(value))return t(
        'Use one value per pin, A through '+pin(inputs-1)+'.',
        '请为 A 至 '+pin(inputs-1)+' 的每个输入指定一个值。',
        'A থেকে '+pin(inputs-1)+' পর্যন্ত প্রতিটি পিনের একটি মান দিন।');
      bits.set(id,Number(value));
    }
    const rows=bits.size?s.rows.filter(row=>[...bits].every(([id,v])=>((row.k>>id)&1)===v)):s.rows;
    if(!rows.length)return t('No replayed rows match these pins. Try all input combinations.',
      '回放中没有符合这些输入的记录。请尝试所有输入组合。','রিপ্লেতে এই ইনপুট মেলেনি। সব ইনপুট সমন্বয় পরীক্ষা করুন।');
    if(gate){
      const n=Number(gate[1]);
      if(!n||n>gateCount)return t('Choose G1 through G'+gateCount+'.','请选择 G1 至 G'+gateCount+'。','G1 থেকে G'+gateCount+' বাছুন।');
      const wire=inputs+1+n;
      const high=rows.filter(r=>r.signalsA[wire]===1).length+'/'+rows.length;
      const status=t('G'+n+' is high in '+high+' matching baseline rows.',
        '符合条件的原始记录中，G'+n+' 有 '+high+' 行为高电平。',
        'মূল সার্কিটের মিলে যাওয়া '+high+'টি সারিতে G'+n+' উচ্চ থাকে।');
      if(scenario.type==='compare')return status+' '+t('Gate numbers in different designs can represent different operations.',
        '两个设计中相同编号的门可能执行不同操作。','দুই নকশায় একই নম্বরের গেট ভিন্ন কাজ করতে পারে।');
      const diff=rows.filter(r=>r.signalsA[wire]!==r.signalsB[wire]).length;
      const visible=rows.filter(r=>r.signalsA[wire]!==r.signalsB[wire]&&r.changed).length;
      return status+' '+t('Its value changes in '+diff+(diff===1?' row.':' rows.')+' '+(diff?'The output also changes in '+visible+' of them.':''),
        '该门的值在 '+diff+' 行发生变化，其中 '+visible+' 行的输出也改变了。',
        'গেটের মান '+diff+'টি সারিতে বদলেছে। এর মধ্যে '+visible+'টি সারিতে আউটপুটও বদলেছে।');
    }
    const affected=rows.filter(r=>r.changed).length+'/'+rows.length;
    const example=rows.find(r=>r.changed)||rows[0];
    return t('The output changes in '+affected+' matching '+(rows.length===1?'row.':'rows.'),
      '符合条件的记录中有 '+affected+' 行的输出改变了。','মিলে যাওয়া '+affected+'টি সারিতে আউটপুট বদলেছে।')+' '+exampleText(example,inputs,t);
  }
  if(/timing|speed|glitch|delay|latency|power|frequency|clock|fast|mhz|速度|时钟|频率|延迟|毛刺|功耗|গতি|গ্লিচ|বিলম্ব|বিদ্যুৎ|ক্লক/i.test(q))return timing;
  if(/optim|improv|reduce|unused|simpl|smaller|优化|改进|冗余|减少|无用|অপ্টিমাইজ|উন্নত|কমা|অব্যবহৃত/i.test(q))return optimization+' '+target;
  if(specific||/sensitiv|influence|important|which input|敏感|影响最大|哪个输入|সংবেদনশীল|কোন ইনপুট|প্রভাব বেশি/i.test(q))return influence;
  if(/correct|pass|match|verify|verified|target|specification|正确|符合|目标|验证|সঠিক|লক্ষ্য|যাচাই/i.test(q))return target+' '+impact;
  if(/future|predict|probab|chance|forecast|rate|未来|概率|预测|ভবিষ্য|পূর্বাভাস|সম্ভাবনা/i.test(q))return impact+' '+t(
    'High outputs go from '+beforeOn+' to '+afterOn+'. Future rates depend on which inputs actually occur.',
    '高电平输出从 '+beforeOn+' 次变为 '+afterOn+' 次。未来占比取决于实际输入分布。',
    'উচ্চ আউটপুট '+beforeOn+' থেকে '+afterOn+' বার হয়েছে। ভবিষ্যতের হার নির্ভর করে কোন ইনপুট কতবার আসবে তার ওপর।');
  const row=s.rows.find(r=>r.changed);
  if(row)return impact+' '+exampleText(row,inputs,t);
  return impact+' '+(s.sampled?t('Run all input combinations before assuming equivalence.','请先检查所有输入组合，再判断是否等效。','সমতুল্য ধরে নেওয়ার আগে সব ইনপুট পরীক্ষা করুন।'):influence);
}

function exampleText(row,inputs,t){
  const pairs=Array.from({length:inputs},(_,i)=>pin(i)+'='+((row.k>>i)&1)).join(', ');
  return t('For example, starting at '+pairs+' gives '+row.a+' → '+row.b+'.',
    '例如，原始输入为 '+pairs+' 时，输出 '+row.a+' → '+row.b+'。',
    'যেমন, মূল ইনপুট '+pairs+' হলে আউটপুট '+row.a+' → '+row.b+'।');
}

// Only aggregate numbers and the user-entered question may leave the browser.
// Never serialize the entire report, CSV history, project metadata or scenario.
function promptFor(s,q){
  const {inputs,gateCount,depth,changed,total,rises,falls,beforeOn,afterOn}=s;
  const values=[inputs,gateCount,depth,changed,total,rises,falls,beforeOn,afterOn];
  const kind=({multi:'simultaneous input overrides',flip:'input flip',pin:'fixed input',gate:'stuck gate',compare:'other chip'})[s.scenario.type];
  let detail='';
  if(s.scenario.type==='multi'){
    const held=s.scenario.values.filter(bit=>bit!==null).length;
    values.push(held,s.distinctTestInputs);
    detail=' ('+held+' held, '+s.distinctTestInputs+' distinct test inputs)';
  }
  if(!kind||!values.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000))return null;
  const prefix='Digital circuit. '+inputs+' inputs, '+gateCount+' gates, depth '+depth+'. '+kind+detail+', '+
    (s.sampled?'replay':'all cases')+'. Output changed '+changed+'/'+total+', rises '+rises+', falls '+falls+
    ', high count '+beforeOn+' to '+afterOn+'. Suggest a follow-up test in one sentence without numbers or hardware predictions. ';
  return prefix.length+q.length<=500?prefix+q:null;
}

function failureMessage(error,t){
  switch(error?.message){
    case 'timeout':return t('Online AI timed out. Try again later.','在线 AI 超时，请稍后重试。','অনলাইন AI সময়মতো সাড়া দেয়নি। পরে আবার চেষ্টা করুন।');
    case 'limit':
    case 'capacity':return t('Online AI is busy. Try again in a minute.','在线 AI 正忙，请一分钟后重试。','অনলাইন AI ব্যস্ত। এক মিনিট পর আবার চেষ্টা করুন।');
    case 'origin':return t('Online AI is available on the official site.','请在官方网站使用在线 AI。','অফিসিয়াল সাইটে অনলাইন AI ব্যবহার করুন।');
    case 'download':
    case 'runtime':
    case 'unavailable':return t('Online AI is unavailable. Local analysis is ready.','在线 AI 暂不可用，已完成本地分析。','অনলাইন AI এখন উপলব্ধ নয়। স্থানীয় বিশ্লেষণ প্রস্তুত।');
    default:return t('No usable online suggestion.','暂无可用的在线建议。','অনলাইন পরামর্শ পাওয়া যায়নি।');
  }
}

export async function askReviewer({question='',summary,language='en',signal,cloud=false,onLocal}){
  signal?.throwIfAborted();
  const t=locale(language);
  const q=String(question).normalize('NFKC').trim();
  const preview=whatIf(summary,q,t);
  const local=t('Local analysis','本地分析','স্থানীয় বিশ্লেষণ')+' · '+(preview?.text??diagnosis(summary,q,t));
  if(!cloud||!q||preview&&!preview.summary)return local;
  const prompt=promptFor(preview?.summary??summary,q);
  if(!prompt||privateText.test(q))return local+'\n'+t(
    'Nothing sent. Use a short question without personal details or credentials.',
    '未发送。请简短提问并移除个人信息和凭据。','কিছু পাঠানো হয়নি। ব্যক্তিগত তথ্য বা গোপন কী ছাড়া ছোট প্রশ্ন লিখুন।');
  onLocal?.(local);
  signal?.throwIfAborted();
  const timer=new AbortController();
  const abort=()=>timer.abort();
  signal?.addEventListener('abort',abort,{once:true});
  // The inference server allows 24.5s including model loading on a cold start.
  const timeout=setTimeout(abort,27000);
  try{
    const {answer}=await suggest(prompt,'qwen',t,timer.signal,'answer',language);
    signal?.throwIfAborted();
    // Optional model text can suggest a next test, never replace measurements.
    const script=language==='zh'?/[一-鿿]/u:language==='bn'?/[অ-৿]/u:/[a-z]/i;
    const checked=answer.normalize('NFKC');
    if(!script.test(checked)||checked.length>500||privateText.test(checked)||/[<>\p{N}]|guarantee|保证|নিশ্চিতভাবে|was withheld|已隐藏/iu.test(checked))throw Error('unsupported');
    return local+'\n'+t('AI suggestion','AI 建议','AI পরামর্শ')+' · '+answer;
  }catch(error){
    signal?.throwIfAborted();
    return local+'\n'+failureMessage(timer.signal.aborted?new Error('timeout'):error,t);
  }finally{
    signal?.removeEventListener('abort',abort);
    clearTimeout(timeout);
  }
}
