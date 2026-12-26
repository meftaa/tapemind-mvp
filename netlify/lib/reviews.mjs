// One bounded, revisioned collection per account. Never accept a client-supplied
// identity, timestamp, summary, rendered report or transcript.
import {randomUUID} from 'node:crypto';
import {assess,validateDesign} from '../../src/web/builder.js';
import {extendInputs,reviewChip} from '../../src/web/parallel-core.js';

const limit=20;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function fields(obj,keys){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==keys.length||
      !keys.every(key=>Object.hasOwn(obj,key)))throw Error('fields');
}
function label(text,max){
  if(typeof text!=='string'||!text.trim()||text.length>max||
     /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(text))throw Error('label');
  return text.trim();
}
function circuit(input){
  fields(input,['inputs','gates']);
  return validateDesign(input);
}

function cleanScenario(input){
  const {type,index,value,values}=input;
  if(type==='multi'){
    fields(input,['type','values']);
    return {type,values};
  }
  if(type==='compare'){
    fields(input,['type','design']);
    return {type,design:circuit(input.design)};
  }
  if(type==='flip'&&value===undefined){
    fields(input,['type','index']);
    return {type,index};
  }
  fields(input,['type','index','value']);
  if(value!==0&&value!==1)throw Error('value');
  return {type,index,value};
}

export function reviewOperation(input){
  fields(input,['revision',Object.hasOwn(input,'review')?'review':'deleteId']);
  const {revision,deleteId,review}=input;
  if(revision!==null&&(typeof revision!=='string'||!uuid.test(revision)))throw Error('revision');
  if(deleteId!==undefined){
    if(typeof deleteId!=='string'||!uuid.test(deleteId))throw Error('id');
    return {deleteId};
  }
  fields(review,['name','chipName','design','target','width','scenario','samples']);
  const {target,width,samples}=review;
  const name=label(review.name,80),chipName=label(review.chipName,160);
  const design=circuit(review.design);
  // Validate the original target even if extending this chip drops its target.
  if(target!==null)assess(design,target);
  const detail=extendInputs({design,target},width);
  const scenario=cleanScenario(review.scenario);
  const {changed,total}=reviewChip(detail,scenario,samples);
  return {review:{name,chipName,design,target,width,scenario,samples,changed,total}};
}

// Only the server can append a new record. Deleting the last item still
// produces a new revision so a stale tab cannot restore a deleted review.
export function updateReviews(reviews,{review,deleteId}){
  if(!Array.isArray(reviews)||reviews.length>limit)throw Error('collection');
  if(review){
    if(reviews.length===limit)return {error:'limit'};
    return {reviews:[{...review,id:randomUUID(),date:new Date().toISOString()},...reviews]};
  }
  const index=reviews.findIndex(item=>item.id===deleteId);
  if(index<0)return {error:'conflict'};
  return {reviews:reviews.filter((_,i)=>i!==index)};
}
