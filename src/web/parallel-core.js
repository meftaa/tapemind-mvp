// Counterfactuals over the builder's acyclic NAND chips. All results are
// deterministic for the supplied inputs. A replay is not a forecast of demand.
import {assess,validateDesign} from './builder.js';

const maxRows=10000;
const maxBytes=1024*1024;
const range=n=>Array.from({length:n},(_,i)=>i);
const validIndex=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;

function checkedRows(rows,total){
  if(!Array.isArray(rows)||!rows.length||rows.length>maxRows)throw Error('rows');
  for(const k of rows)if(!validIndex(k,total))throw Error('row');
  return rows;
}

// CSV and tab-separated spreadsheet data use A first (least significant bit).
// The optional Count column is explicit so extra bits never become weights.
export function parseSamples(text,inputs){
  if(!Number.isInteger(inputs)||inputs<1||inputs>8)throw Error('inputs');
  if(typeof text!=='string'||text.length>maxBytes||new TextEncoder().encode(text).length>maxBytes)throw Error('size');
  if(text.trimStart().startsWith('['))return checkedRows(JSON.parse(text.trim()),2**inputs);
  const header=range(inputs).map(i=>String.fromCharCode(65+i));
  const ids=[];
  let first=true,weighted=false,lineNumber=0;
  for(const line of text.split(/\r\n?|\n/)){
    lineNumber++;
    if(!line.trim())continue;
    const fail=code=>{throw Object.assign(Error(code),{line:lineNumber})};
    const raw=line.replace(/^\uFEFF/,'');
    const cols=raw.split(/[,\t]/,inputs+2).map(s=>s.trim().replace(/^"([^"]*)"$/,'$1'));
    if(first){
      first=false;
      if(header.every((h,i)=>cols[i]?.toUpperCase()===h)){
        weighted=cols[inputs]?.toLowerCase()==='count';
        if(cols.length!==inputs+Number(weighted))fail('columns');
        continue;
      }
    }
    if(!weighted&&cols.length===1&&cols[0].length===inputs)cols.splice(0,1,...cols[0]);
    if(cols.length!==inputs+Number(weighted))fail('columns');
    const weight=weighted?cols.pop():'1';
    if(!/^[1-9]\d{0,4}$/.test(weight))fail('count');
    if(ids.length+Number(weight)>maxRows)fail('rows');
    if(!cols.every(v=>v==='0'||v==='1'))fail('bit');
    const k=cols.reduce((k,v,i)=>k|(Number(v)<<i),0);
    for(let i=0;i<Number(weight);i++)ids.push(k);
  }
  return checkedRows(ids,2**inputs);
}

export function generateSamples(inputs,pattern,count){
  if(!Number.isInteger(inputs)||inputs<1||inputs>8)throw Error('inputs');
  if(!Number.isInteger(count)||count<1||count>maxRows)throw Error('count');
  const size=2**inputs;
  switch(pattern){
    case 'cycle':return range(count).map(i=>i%size);
    case 'random':return range(count).map(()=>Math.floor(Math.random()*size));
    case 'single':return range(count).map(i=>1<<(i%inputs));
    case 'extremes':return range(count).map(i=>i%2?size-1:0);
    default:throw Error('pattern');
  }
}

// Preserve order, including non-adjacent duplicates. Group long runs for editing.
export function sampleCSV(rows,inputs){
  if(!Number.isInteger(inputs)||inputs<1||inputs>8)throw Error('inputs');
  checkedRows(rows,2**inputs);
  const columns=range(inputs);
  const lines=[columns.map(i=>String.fromCharCode(65+i)).join(',')+',Count'];
  for(let i=0;i<rows.length;){
    const start=i,k=rows[i++];
    while(rows[i]===k)i++;
    lines.push(columns.map(bit=>(k>>bit)&1).join(',')+','+(i-start));
  }
  return lines.join('\n');
}

// Insert new pins before the first gate in TAP-02 wire order. Retain every
// original NAND, including any mistakes. The extra gates are for review only.
export function extendInputs({design,target},inputs){
  const original=validateDesign(design);
  const delta=inputs-original.inputs;
  if(!Number.isInteger(inputs)||delta<0||inputs>8)throw Error('inputs');
  if(!delta)return {design:original,target};
  const base=original.inputs+2;
  const gates=original.gates.map(pair=>pair.map(w=>w<base?w:w+delta));
  const nand=(a,b)=>inputs+1+gates.push([a,b]);
  const invert=a=>nand(a,a);
  const known=['AND','OR','NAND','NOR','XOR','XNOR'].includes(target);
  const negative=target==='NAND'||target==='NOR';
  let out=inputs+1+gates.length;
  if(negative)out=invert(out);
  for(let i=base;i<inputs+2;i++){
    if(target==='AND'||target==='NAND')out=invert(nand(out,i));
    else if(target==='OR'||target==='NOR')out=nand(invert(out),invert(i));
    else{
      // Parity composes directly, including XNOR. For other custom
      // functions this is explicitly an XOR of the output and extra pins.
      const joint=nand(out,i);
      out=nand(nand(out,joint),nand(i,joint));
    }
  }
  if(negative)invert(out);
  if(gates.length>64)throw Error('capacity');
  return {design:validateDesign({inputs,gates}),target:known?target:null};
}

// TAP-02 wires: constants 0 and 1, then the input pins, then gate outputs.
// For a stuck gate we override its output before evaluating downstream gates.
function trace(design,k,stuck=-1,value=0){
  const s=[0,1];
  for(let i=0;i<design.inputs;i++)s.push((k>>i)&1);
  for(let i=0;i<design.gates.length;i++){
    const [a,b]=design.gates[i];
    s.push(i===stuck?value:1-(s[a]&s[b]));
  }
  return Object.freeze(s);
}

export function reviewChip(detail,scenario={type:'flip',index:0},samples=null){
  const {design,target}=detail;
  const expectedDefined=target!=null&&target!=='';
  // A targetless design still needs structural validation and a topology
  // report. Discard the reference results in that case.
  const base=assess(design,expectedDefined?target:'XOR');
  const chip=base.design;
  const {type,index,value}=scenario;
  let alternative=chip,mask=0,high=0;
  if(type==='multi'){
    // Null keeps the pin's original bit on each row. Zero is an explicit hold.
    const {values}=scenario;
    if(!Array.isArray(values)||values.length!==chip.inputs)throw Error('width');
    for(let i=0;i<chip.inputs;i++){
      const bit=values[i];
      if(bit===null)continue;
      if(bit!==0&&bit!==1)throw Error('value');
      mask|=1<<i;
      high|=bit<<i;
    }
  }else if(type==='compare'){
    alternative=validateDesign(scenario.design);
    if(alternative.inputs!==chip.inputs)throw Error('width');
  }else{
    if(!['flip','pin','gate'].includes(type))throw Error('scenario');
    if(!validIndex(index,type==='gate'?chip.gates.length:chip.inputs))throw Error('index');
    if(type!=='flip'&&value!==0&&value!==1)throw Error('value');
  }
  const cases=range(base.total);
  const ids=samples===null?cases:checkedRows(samples,base.total);
  const original=cases.map(k=>trace(chip,k));
  // Evaluate at most 256 distinct pairs, even for a 10,000-row history.
  const pairs=cases.map(k=>{
    let altK=(k&~mask)|high;
    if(type==='flip')altK=k^(1<<index);
    if(type==='pin')altK=(k&~(1<<index))|(value<<index);
    const signalsA=original[k];
    const signalsB=type==='gate'?trace(chip,k,index,value):
      type==='compare'?trace(alternative,k):original[altK];
    const a=signalsA.at(-1),b=signalsB.at(-1);
    return Object.freeze({k,altK,a,b,changed:a!==b,signalsA,signalsB});
  });
  const rows=ids.map(k=>pairs[k]);
  let rises=0,falls=0,beforeOn=0,afterOn=0;
  for(const {a,b} of rows){
    beforeOn+=a;
    afterOn+=b;
    if(b>a)rises++;
    if(b<a)falls++;
  }
  // Each release keeps every other override in place. Count duplicates
  // in a history exactly as in the impact report.
  const multi={};
  if(type==='multi'){
    multi.distinctTestInputs=new Set(rows.map(row=>row.altK)).size;
    multi.releaseChanges=range(chip.inputs).map(i=>{
      const bit=1<<i;
      if(!(mask&bit))return null;
      let n=0;
      for(const {k,altK,b} of rows){
        if(((k^altK)&bit)&&original[altK^bit].at(-1)!==b)n++;
      }
      return n;
    });
  }
  // Sensitivity and target checks always cover the full truth table. The
  // reference is the intended output for the original (pre-fault) input.
  const sensitivity=range(chip.inputs).map(i=>
    cases.filter(k=>pairs[k].a!==pairs[k^(1<<i)].a).length);
  return {
    rows,total:rows.length,changed:rises+falls,rises,falls,beforeOn,afterOn,
    depth:base.outputDepth,unused:base.unusedGates.map(wire=>wire-chip.inputs-2),
    ...multi,sensitivity,totalCases:base.total,expectedDefined,
    matches:expectedDefined?base.matched:null,
    firstMismatch:expectedDefined&&base.mismatches.length?{
      k:base.mismatches[0],expected:Number(base.expected[base.mismatches[0]]),actual:pairs[base.mismatches[0]].a
    }:null,
    alternativeMatches:expectedDefined?pairs.filter(({b,k})=>b===Number(base.expected[k])).length:null
  };
}
