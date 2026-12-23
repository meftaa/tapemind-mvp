// Shared deterministic SDK. No network calls or browser state.
import {assess, validateDesign} from './builder.js';
import {canonicalJson, sha256Hex} from '../core/hex.js';
import {compileConstruction} from '../candidate/compiler.js';

export async function createPassport(design, target) {
  const r = assess(design, target);
  // Circuit DNA follows the exact ordered graph, including unused gates.
  const body = {
    format:'TapeMind/1', stage:r.stage, design:r.design, target:r.target,
    dna:await sha256Hex(canonicalJson(r.design)), outputs:r.outputs,
    expected:r.expected, matched:r.matched, total:r.total, depth:r.outputDepth
  };
  return {...body, digest:await sha256Hex(canonicalJson(body))};
}

export async function replayPassport(document) {
  const fresh = await createPassport(document.design, document.target);
  if (canonicalJson(document) !== canonicalJson(fresh)) throw Error('Evidence differs from replay');
  return fresh;
}

export async function batch(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw Error('Expected 1–100 requests');
  return Promise.all(Array.from(items, async item => {
    try {
      const passport = await createPassport(item.design,item.target);
      return {status:passport.total===passport.matched?'MATCH':'MISMATCH',passport};
    } catch { return {status:'ERROR'}; }
  }));
}

// Eliminate dead gates and share equal subexpressions, including reversed input pairs.
function simplify(design) {
  const {inputs,gates} = design, base = inputs+2;
  const nodes = [], ids = new Map(), refs = Array.from({length:base},(_,i)=>i);
  for (const [x,y] of gates) {
    const a=refs[x], b=refs[y], key=Math.min(a,b)+','+Math.max(a,b);
    if(!ids.has(key)) {
      ids.set(key,base+nodes.length);
      nodes.push([a,b]);
    }
    refs.push(ids.get(key));
  }
  const out=[], remap=new Map();
  function copy(id) {
    if(id<base)return id;
    if(!remap.has(id)) {
      const pair=nodes[id-base].map(copy);
      remap.set(id,base+out.length);
      out.push(pair);
    }
    return remap.get(id);
  }
  copy(refs.at(-1));
  return {inputs,gates:out};
}

// Synthesize a separate implementation of the declared rule.
export function reference(inputs,target) {
  if (!Number.isInteger(inputs)||inputs<1||inputs>8) throw Error('Invalid width');
  const gates=[], pins=Array.from({length:inputs},(_,i)=>i+2);
  const nand=(a,b)=>inputs+1+gates.push([a,b]);
  const invert=a=>nand(a,a);
  const and=(a,b)=>invert(nand(a,b));
  const or=(a,b)=>nand(invert(a),invert(b));
  const xor=(a,b)=>{const p=nand(a,b);return nand(nand(a,p),nand(b,p))};
  function reduce(xs,fn) {
    if(xs.length===1)return xs[0];
    const mid=xs.length>>1;
    return fn(reduce(xs.slice(0,mid),fn),reduce(xs.slice(mid),fn));
  }
  if(target==='CAP'&&inputs===8) {
    return {inputs,gates:compileConstruction('borrow-ripple').gates.map(({a,b})=>[a,b])};
  }
  if(target==='MAJ'&&inputs===3) {
    const [a,b,c]=pins;
    nand(nand(a,b),nand(c,or(a,b)));
  } else if(target==='NOT'&&inputs===1) invert(2);
  else {
    const op=new Map([['AND',and],['NAND',and],['OR',or],['NOR',or],['XOR',xor],['XNOR',xor]]).get(target);
    if(!op)throw Error('Unsupported target');
    const out=reduce(pins,op);
    if(target==='NAND'&&inputs>1)gates.pop();
    else if(['NOR','XNOR','NAND'].includes(target))invert(out);
    else if(inputs===1)invert(invert(out));
  }
  return validateDesign({inputs,gates});
}

export function diagnose(design,target) {
  const original=assess(design,target), failing=original.mismatches.length>0;
  const choices=[reference(original.design.inputs,target)];
  if(!failing)choices.push(simplify(original.design));
  const options=choices.map(d=>assess(d,target)).filter(r=>!r.mismatches.length &&
    (failing || (r.outputs===original.outputs && r.nandCount<=original.nandCount &&
    r.outputDepth<=original.outputDepth &&
    (r.nandCount<original.nandCount || r.outputDepth<original.outputDepth))));
  options.sort((a,b)=>a.nandCount-b.nandCount||a.outputDepth-b.outputDepth);
  return {original,candidate:options[0]??null};
}

export function shareFragment({design,target}) {
  const r=assess(design,target);
  return '#passport?data='+encodeURIComponent(JSON.stringify([r.design,r.target]));
}

export function readFragment(fragment) {
  const prefix='#passport?data=';
  if(fragment.length>4096||!fragment.startsWith(prefix))throw Error('Invalid link');
  const data=JSON.parse(decodeURIComponent(fragment.slice(prefix.length)));
  if(!Array.isArray(data)||data.length!==2)throw Error('Invalid link');
  const r=assess(...data);
  return {design:r.design,target:r.target};
}
