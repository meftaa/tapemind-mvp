// Browser-only orchestration. A local nearest-centroid classifier routes bounded tasks.
// All verdicts are computed on the actual design, independently of text generation.
const training={
 inspect:['analyze my circuit explain logic truth table','check this design inspect my gates','what does this circuit do','分析电路 解释设计 真值表 查看逻辑'],
 improve:['optimize optimize optimize my circuit remove duplicate nand gates','make it smaller reduce size improve','simplify design fewer gates','优化电路 减少门数 简化设计'],
 test:['verify compare check against expected test specification','find a mismatch counterexample test expected outputs','验证 测试 对比 预期输出 反例'],
 index:['network status latest indexed block activity','ecosystem monitor watch radar changes','区块 链上监控 索引 生态 网络状态'],
 build:['create generate build design make a new circuit for','construct logic from expression','创建 生成 构建 新建']
};
function vector(text){
  const words=text.toLowerCase().match(/[a-z]+|[\u3400-\u9fff]/gu)||[];
  const counts=new Map();
  for(const word of words)if(!['a','the','my','this','it','do','is','a','for','and','to'].includes(word))counts.set(word,(counts.get(word)||0)+1);
  return counts;
}
function norm(v){return Math.hypot(...v.values())||1}
const model=Object.entries(training).map(([label,examples])=>[label,vector(examples.join(' '))]);
function intent(q){
  if(/বিশ্লেষণ/.test(q))return 'inspect';
  if(/সরল|কমাও/.test(q))return 'improve';
  if(/যাচাই|পরীক্ষা/.test(q))return 'test';
  if(/নেটওয়ার্ক|রাডার/.test(q))return 'index';
  if(/তৈরি|বানাও/.test(q))return 'build';
  const v=vector(q);
  const ranking=model.map(([label,w])=>[label,[...v].reduce((n,[k,x])=>n+(w.get(k)||0)*x,0)/(norm(w)*norm(v))]).sort((a,b)=>b[1]-a[1]);
  return ranking[0][1]>0.09?ranking[0][0]:'help';
}
function check(d){
  if(!d||!Number.isInteger(d.inputs)||d.inputs<1||d.inputs>8||!Array.isArray(d.gates)||!d.gates.length||d.gates.length>64)throw Error('Invalid circuit');
  for(const [i,pair] of d.gates.entries())if(!Array.isArray(pair)||pair.length!==2||!pair.every(x=>Number.isInteger(x)&&x>=0&&x<i+d.inputs+2))throw Error('Invalid reference');
}
export function simulate(d){
  check(d);
  let bits='';
  for(let n=0;n<2**d.inputs;n++){
    const s=[0,1,...Array.from({length:d.inputs},(_,i)=>(n>>i)&1)];
    for(const [a,b] of d.gates)s.push(1-(s[a]&s[b]));
    bits+=s.at(-1);
  }
  return bits;
}
function analyze(d){
  const start=2+d.inputs;
  const depths=Array(start).fill(0);
  for(const [a,b] of d.gates)depths.push(Math.max(depths[a],depths[b])+1);
  const reachable=new Set();
  function visit(i){
    if(i<start||reachable.has(i))return;
    reachable.add(i);d.gates[i-start].forEach(visit);
  }
  visit(depths.length-1);
  return {depth:depths.at(-1),unused:d.gates.length-reachable.size};
}
function simplify(d){
  const start=2+d.inputs,seen=new Map(),gates=[],mapped=new Map();
  function wire(i){
    if(i<start)return i;
    if(mapped.has(i))return mapped.get(i);
    const pair=d.gates[i-start].map(wire).sort((a,b)=>a-b);
    const key=pair.join(',');
    if(!seen.has(key)){seen.set(key,start+gates.length);gates.push(pair)}
    mapped.set(i,seen.get(key));
    return seen.get(key);
  }
  wire(start+d.gates.length-1);
  return {inputs:d.inputs,gates};
}
const templates={
 XOR:[[2,3],[2,4],[3,4],[5,6]],AND:[[2,3],[4,4]],OR:[[2,2],[3,3],[4,5]],NAND:[[2,3]],
 NOR:[[2,2],[3,3],[4,5],[6,6]],XNOR:[[2,3],[2,4],[3,4],[5,6],[7,7]],NOT:[[2,2]]
};
const reference={XOR:'0110',AND:'0001',OR:'0111',NAND:'1110',NOR:'1000',XNOR:'1001',NOT:'10'};
function spec(q){
 const raw=q.match(/(?:^|\s)([01]{2,256})$/)?.[1];
 const key=q.toUpperCase().match(/\b(XOR|XNOR|AND|OR|NAND|NOT|NOR)\b/)?.[1];
 return {key,raw};
}
export const jobs={
  planner:q=>({mode:intent(q),...spec(q)}),
  designer:({mode,key,design})=>{
    const d=mode==='build'?{inputs:key==='NOT'?1:2,gates:templates[key].map(p=>[...p])}:design;
    check(d);return d;
  },
  structure:analyze,
  simulation:simulate,
  optimizer:simplify,
  equivalence:({alternative,bits})=>simulate(alternative)===bits,
  review:({target,bits,equivalent})=>{
    const mismatch=target?[...bits].findIndex((bit,i)=>bit!==target[i]):null;
    return {mismatch,permitted:equivalent&&(mismatch===null||mismatch===-1)};
  },
  evidence:async candidate=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({inputs:candidate.inputs,gates:candidate.gates})))),v=>v.toString(16).padStart(2,'0')).join('')
};
function run(job,input){
  if(typeof Worker==='undefined')return jobs[job](input);
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./task-worker.js',import.meta.url),{type:'module'});
    const timer=setTimeout(()=>finish(false),10000);
    function finish(ok,value){
      clearTimeout(timer);worker.terminate();
      if(ok)resolve(value);else reject(Error('Task unavailable'));
    }
    worker.onmessage=e=>finish(e.data.ok,e.data.value);
    worker.onerror=()=>finish(false);
    worker.postMessage({job,input});
  });
}
export async function coordinate(q,design,radar){
  if(typeof q!=='string'||q.length>320)throw Error('Invalid request');
  const {key,raw,mode}=await run('planner',q);
  if(mode==='index')return {mode,radar};
  if(mode==='help')return {mode};
  if(mode==='build'&&(!key||raw))return {mode:'help'};
  const d=await run('designer',{mode,key,design});
  const target=raw||reference[key]||null;
  if(mode==='test'&&!target)return {mode:'help'};
  if(target&&target.length!==2**d.inputs)return {mode:'shape',length:2**d.inputs};
  const [bits,stats,alternative]=await Promise.all([run('simulation',d),run('structure',d),run('optimizer',d)]);
  const equivalent=await run('equivalence',{alternative,bits});
  const candidate=mode==='improve'?alternative:d;
  const {mismatch,permitted}=await run('review',{target,bits,equivalent});
  const hash=await run('evidence',candidate);
  return {mode,inputs:d.inputs,gates:d.gates.length,stats,bits,target,mismatch,alternativeGates:alternative.gates.length,equivalent,hash,permitted,candidate};
}

// Definitions are grounded in the complete two-input vectors, never model guesses.
const glossary={
 XOR:['Exactly one input is 1.','两个输入不同。','ঠিক একটি ইনপুট ১।'],
 XNOR:['Both inputs are equal.','两个输入相同。','ইনপুট দুটি সমান।'],
 OR:['At least one input is 1.','至少一个输入为 1。','অন্তত একটি ইনপুট ১।'],
 AND:['Both inputs are 1.','两个输入均为 1。','দুটি ইনপুটই ১।'],
 NOT:['The input is 0.','输入为 0。','ইনপুট ০।'],
 NOR:['Both inputs are 0.','两个输入均为 0。','দুটি ইনপুটই ০।'],
 NAND:['At least one input is 0.','至少一个输入为 0。','অন্তত একটি ইনপুট ০।']
};
export function lookup(q,zh,bn=false){
 const names=[...new Set(q.replace(/异或/g,' XOR ').replace(/与非门/g,' NAND ').replace(/或非门/g,' NOR ').replace(/同或/g,' XNOR ').replace(/与门/g,' AND ').replace(/或门/g,' OR ').replace(/非门/g,' NOT ').match(/\b(?:XOR|XNOR|OR|AND|NOT|NOR|NAND)\b/gi)||[])];
 const found=names.filter(n=>n===n.toUpperCase()||!['or','and','not'].includes(n.toLowerCase())||new RegExp('(?:what is|define|explain) '+n+'(?: gate)?[?.! ]*$','i').test(q));
 return found.map(n=>{
   const name=n.toUpperCase(),inputs=name==='NOT'?1:2;
   const bits=simulate({inputs,gates:templates[name]});
   if(bits!==reference[name])throw Error('Truth table mismatch');
   return name+' · '+(bn?'আউটপুট ১ হয় যখন ':zh?'输出为 1 的条件为 ':'Output is 1 when ')+glossary[name][bn?2:zh?1:0]+'\n'+[...bits].map((b,i)=>i.toString(2).padStart(inputs,'0')+' → '+b).join('   ');
 }).join('\n\n');
}
