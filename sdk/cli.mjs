import {batch,replayPassport} from './index.mjs';
import {readFileSync,statSync} from 'node:fs';
try {
  const [mode,file]=process.argv.slice(2);
  if(!['batch','replay'].includes(mode)||!file)throw Error('Expected batch or replay and a JSON filename');
  const stat=statSync(file);
  if(!stat.isFile()||stat.size>1000000)throw Error('Expected a file up to 1 MB');
  const input=JSON.parse(readFileSync(file,'utf8'));
  if(mode==='batch') {
    const rows=await batch(input);
    console.log(JSON.stringify(rows,null,2));
    process.exitCode=rows.some(r=>r.status==='ERROR')?2:rows.some(r=>r.status==='MISMATCH')?1:0;
  } else {
    const p=await replayPassport(input);
    console.log('Reproduced',p.digest,p.matched+'/'+p.total,p.stage);
    if(p.matched!==p.total)process.exitCode=1;
  }
} catch {console.error('Invalid request or evidence differs from replay');process.exitCode=2}
