import {isQuestion} from './studio-help.js';
import {describeCircuit,readApp} from './apps.js';
import {assess} from './builder.js';

export function checkedRoute(spec,prompt,t){
  if(typeof spec!=='string'||!/^(?:(?:AND|NAND|OR|NOR|XOR|XNOR) [2-8]|NOT 1|MAJ 3|LIMIT (?:[0-9]|1[0-5]))$/.test(spec))throw Error('invalid');
  const [op,n]=spec.split(' ');
  const instruction=op==='MAJ'?'majority':op==='LIMIT'?spec:op==='NOT'?'NOT':n+'-input '+op;
  const route=describeCircuit(instruction,t);
  const known=describeCircuit(prompt,t);
  if(!route||(known&&route!==known))throw Error('conflict');
  const app=readApp(route,t);
  const result=assess(app.design,app.target);
  if(result.mismatches.length||result.matched!==2**app.design.inputs)throw Error('invalid');
  return route;
}

export function studioMode(prompt,t){
  if(prompt.length>160)return 'answer';
  if(describeCircuit(prompt,t))return 'build';
  return isQuestion(prompt)?'answer':'auto';
}

export async function suggest(prompt,provider,t,signal,mode='build',language='en'){
  const response=await fetch('/api/generate',{method:'POST',credentials:'omit',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,prompt,mode,language}),signal});
  const data=await response.json();
  if(!response.ok||data.provider!==provider)throw Error(data.error||'unavailable');
  if(mode!=='build'&&typeof data.answer==='string'&&data.answer.trim()&&data.answer.length<=3000)return {answer:data.answer.trim()};
  if(mode==='answer')throw Error('invalid');
  return {route:checkedRoute(data.spec,prompt,t),spec:data.spec};
}

async function localReply(prompt,language,signal){
  const model=globalThis.LanguageModel;
  if(!model||await model.availability()!=='available')throw Error('unavailable');
  const session=await model.create({signal,initialPrompts:[{role:'system',content:
    'Answer questions about circuits, electronics and TapeMind in the user’s language. Default language: '+language+'. Be concise. Never request secrets. TapeMind builds NAND circuits in 2D and 3D, checks truth tables and autosaves one local draft. Ask for details if uncertain.'}]});
  try{
    const answer=await session.prompt(prompt,{signal});
    if(!answer?.trim())throw Error('invalid');
    return {answer};
  }finally{session.destroy()}
}

// Retry only service failures. A refused request or conflicting proposal must stay refused.
export async function generateCircuit(prompt,t,signal,cloud,ask=suggest,language='en',mode=studioMode(prompt,t)){
  if(!cloud)return mode==='build'?{route:describeCircuit(prompt,t)}:localReply(prompt,language,signal);
  try{
    return await remoteReply(prompt,t,signal,ask,language,mode);
  }catch(error){
    if(mode==='build'||signal.aborted||!globalThis.LanguageModel||!['capacity','unavailable','unconfigured','limit'].includes(error.message))throw error;
    return localReply(prompt,language,signal).catch(()=>{throw error});
  }
}

async function remoteReply(prompt,t,signal,ask,language,mode){
  try{
    return await ask(prompt,'groq',t,signal,mode,language);
  }catch(error){
    if(signal.aborted||!['capacity','unavailable','unconfigured','limit'].includes(error.message))throw error;
    const route=describeCircuit(prompt,t);
    if(route)return {route};
    if(error.message==='limit')throw error;
    return ask(prompt,'openrouter',t,signal,mode,language);
  }
}
