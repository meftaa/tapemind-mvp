// Public, pinned model. Only the server downloads weights. Prompts stay on this host.
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {rename,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {getLlama,LlamaChatSession} from 'node-llama-cpp';
import {circuitMessages,reviewAnswer} from '../src/web/circuit-context.js';

const revision='9217f5db79a29953eb74d5343926648285ec7e67';
const file='qwen2.5-0.5b-instruct-q4_0.gguf';
const url='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/'+revision+'/'+file;
const digest='7671c0c304e6ce5a7fc577bcb12aba01e2c155cc2efd29b2213c95b18edaf6ed';
const length=428730208;
const path=join(tmpdir(),digest+'.gguf');

async function weights(signal){
  if((await stat(path).catch(()=>null))?.size===length)return;
  const part=path+'.part';
  try{
    const response=await fetch(url,{signal});
    if(!response.ok)throw Error('download');
    const hash=createHash('sha256');
    let received=0;
    await pipeline(response.body,async function* limit(chunks){
      for await(const chunk of chunks){
        received+=chunk.byteLength;
        if(received>length)throw Error('integrity');
        hash.update(chunk);
        yield chunk;
      }
    },createWriteStream(part,{mode:0o600}),{signal});
    if(received!==length||hash.digest('hex')!==digest)throw Error('integrity');
    await rename(part,path);
  }finally{await rm(part,{force:true})}
}

let model,busy=false;
export async function respond(prompt,language){
  if(busy)return {error:'capacity'};
  busy=true;
  const signal=AbortSignal.timeout(24500);
  let context,stage='download';
  try{
    if(!model){
      const [runtime,download]=await Promise.allSettled([
        getLlama({gpu:false,build:'never',maxThreads:2}),weights(signal)
      ]);
      if(download.status==='rejected')return {error:signal.aborted?'timeout':'download'};
      if(runtime.status==='rejected')return {error:'runtime'};
      const llama=runtime.value;
      stage='load';
      model=await llama.loadModel({modelPath:path,useMmap:true,gpuLayers:0});
    }
    stage='context';
    context=await model.createContext({contextSize:1536,batchSize:128,threads:2});
    const [system,user]=circuitMessages(prompt,language);
    const chat=new LlamaChatSession({contextSequence:context.getSequence(),
      systemPrompt:system.content});
    stage='inference';
    // End generation once the requested number of sentences is complete.
    // An actual deadline must never turn an unfinished reply into a success.
    const done=new AbortController();
    const count=/一句话|简述|one (?:english )?sentence|in brief/i.test(prompt)?1:2;
    let output='',complete='';
    const result=await chat.promptWithMeta(user.content,{
      temperature:0,maxTokens:100,signal:AbortSignal.any([signal,done.signal]),stopOnAbortSignal:true,
      onTextChunk(chunk){
        output+=chunk;
        const ends=[...output.matchAll(/[。！？]|[.!?](?=\s)/g)];
        if(ends.length>=count&&!complete){
          complete=output.slice(0,ends[count-1].index+1);
          done.abort();
        }
      }
    });
    signal.throwIfAborted();
    let text=(complete||result.responseText).trim();
    if(!complete&&result.stopReason==='maxTokens'){
      const ends=[...text.matchAll(/[。！？]|[.!?](?=\s|$)/g)];
      if(!ends.length)return {error:'incomplete'};
      text=text.slice(0,ends.at(-1).index+1);
    }
    if(!text)return {error:'empty'};
    const answer=reviewAnswer(prompt,language,text.trim());
    return answer?{answer}:{error:'filtered'};
  }catch{
    return {error:signal.aborted?'timeout':stage};
  }finally{
    try{await context?.dispose()}finally{busy=false}
  }
}
