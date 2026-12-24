import {assess} from './builder.js';
export function snapshot(detail){
  const {design,target,sample,pos}=detail;
  const r=assess(design,target);
  if(!Number.isInteger(sample)||sample<0||sample>=r.total)throw Error('Invalid row');
  const record={design:r.design,target,sample,stage:r.stage};
  // Layout is optional for previously saved versions. Never pass unchecked
  // coordinates from storage to the SVG editor.
  if(Array.isArray(pos)&&pos.length===r.nandCount&&Array.from(pos).every(pair=>
    Array.isArray(pair)&&pair.length===2&&Array.from(pair).every((n,i)=>Number.isFinite(n)&&n>=(i?12:124)&&n<=50000)
  ))record.pos=structuredClone(pos);
  return record;
}

// Rebuild each record from verified fields. Never persist arbitrary input as metadata.
export function cleanWorkspace(value){
  if(!Array.isArray(value.projects)||value.projects.length>100)throw Error('projects');
  const draft=value.draft===null?null:snapshot(value.draft);
  const projects=value.projects.map(item=>{
    const {name,date,version,favorite}=item;
    if(typeof name!=='string'||!name.trim()||name.length>56||
       typeof date!=='string'||new Date(date).toISOString()!==date||
       !Number.isSafeInteger(version)||version<1||version>1e9)throw Error('project');
    return {...snapshot(item),name,date,version,favorite:favorite===true};
  });
  return {draft,projects};
}
