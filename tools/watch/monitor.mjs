import {link, mkdir, readFile, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {readIndex} from '../../src/web/radar.js';
import {LIVE_EXAMPLES, NETWORKS} from '../../src/core/networks.js';
import {canonicalJson} from '../../src/core/hex.js';

const hash = s=>typeof s==='string' && /^0x[0-9a-f]{64}$/i.test(s);
const integer = n=>Number.isSafeInteger(n)&&n>=0;
function normalize(snapshot,index,id) {
  const {network,processor}=LIVE_EXAMPLES[index];
  const {block,hash:blockHash,chainId,implementation,sealed,factoryPinMatches}=snapshot;
  if (!hash(blockHash)||!integer(block)||!block||snapshot.processor!==processor||
      chainId!==NETWORKS[network].chainId||typeof implementation!=='string'||
      !/^0x[0-9a-f]{40}$/i.test(implementation)||typeof sealed!=='boolean'||
      typeof factoryPinMatches!=='boolean') throw Error('Invalid snapshot');
  const row=snapshot.rows.find(r=>r.id===id);
  if(!row||row.unavailable||!hash(row.digest)||![row.inputs,row.outputs,row.state,row.gates].every(integer))
    throw Error('Incomplete circuit');
  const {inputs,outputs,state,gates,digest}=row;
  return {block,hash:blockHash,chainId,processor,implementation,sealed,factoryPinMatches,
    rows:[{id,inputs,outputs,state,gates,digest}]};
}

export async function monitor({index,id,runs=1,dir='.tapemind-state/watch',hook,
    read=readIndex,post=fetch,pause=wait,log=console.log}) {
  if (!integer(index)||index>=LIVE_EXAMPLES.length||!integer(id)||!id||!integer(runs)||runs<1||runs>60)
    throw Error('Invalid arguments');
  const url=hook?new URL(hook):null;
  if(url&&(url.protocol!=='https:'||url.username||url.password||url.hash))throw Error('Invalid endpoint');
  const file=join(dir,index+'-'+id+'.json');
  let baseline;
  try { baseline=normalize(JSON.parse(await readFile(file,'utf8')),index,id); }
  catch(err){ if(err.code!=='ENOENT')throw err; }
  let last=baseline;
  for(let i=0;i<runs;i++){
    if(i)await pause(60000);
    const now=normalize(await read(index,[id]),index,id);
    if(last&&now.block<last.block)throw Error('Regressed block');
    let status='UNCHANGED';
    if(!baseline){
      await mkdir(dir,{recursive:true,mode:0o700});
      const tmp=file+'.'+randomUUID();
      await writeFile(tmp,canonicalJson(now),{mode:0o600,flag:'wx'});
      try{await link(tmp,file)}finally{await unlink(tmp)}
      baseline=now;
      status='BASELINE';
    }
    const changed=['implementation','sealed','factoryPinMatches','rows'].filter(k=>canonicalJson(now[k])!==canonicalJson(baseline[k]));
    if(last&&last.block===now.block&&last.hash!==now.hash)changed.push('block hash');
    if(changed.length)status='DRIFT';
    const event={status,changed,baselineBlock:baseline.block,...now};
    log(JSON.stringify(event));
    if(changed.length){
      if(url){
        const res=await post(url,{method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000),
          headers:{'Content-Type':'application/json'},body:JSON.stringify(event)});
        await res.body?.cancel();
        if(!res.ok)throw Error('Alert rejected');
      }
      return 2;
    }
    last=now;
  }
  return 0;
}
