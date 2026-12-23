import {monitor} from './monitor.mjs';
const args=process.argv.slice(2);
if(args.length<2||args.length>3||args.some(v=>!/^\d+$/.test(v))){
  console.error('Usage: node tools/watch/run.mjs <processor index 0–2> <circuit ID> [checks 1–60]');
  process.exitCode=1;
}else{
  const [index,id,runs]=args.map(Number);
  try{
    process.exitCode=await monitor({index,id,runs,hook:process.env.TAPEMIND_WATCH_WEBHOOK});
  }catch(error){
    console.error(error.kind==='rate_limited'?'Rate limited. Monitoring stopped.':'Check, storage or notification failed. Monitoring stopped.');
    process.exitCode=1;
  }
}
