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

export async function suggest(prompt,provider,t,signal){
  const response=await fetch('/api/generate',{method:'POST',credentials:'omit',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,prompt}),signal});
  const data=await response.json();
  if(!response.ok||data.provider!==provider)throw Error(data.error||'unavailable');
  return {route:checkedRoute(data.spec,prompt,t),spec:data.spec};
}

// Retry only service failures. A refused request or conflicting proposal must stay refused.
export async function generateCircuit(prompt,t,signal,cloud,ask=suggest){
  if(!cloud)return {route:describeCircuit(prompt,t)};
  try{
    return await ask(prompt,'groq',t,signal);
  }catch(error){
    if(signal.aborted||!['capacity','unavailable','unconfigured','limit'].includes(error.message))throw error;
    const route=describeCircuit(prompt,t);
    if(route)return {route};
    if(error.message==='limit')throw error;
    return ask(prompt,'openrouter',t,signal);
  }
}
