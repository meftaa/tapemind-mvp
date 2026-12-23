import {env,pipeline} from '/ml/transformers.min.js';
const model='HuggingFaceTB/SmolLM2-135M-Instruct';
const revision='12fd25f77366fa6b3b4b768ec3050bf629380bac';
const base='https://huggingface.co/'+model+'/resolve/'+revision+'/';
const files={
 'config.json':'8eb740e8bbe4cff95ea7b4588d17a2432deb16e8075bc5828ff7ba9be94d982a',
 'generation_config.json':'87b916edaaab66b3899b9d0dd0752727dff6666686da0504d89ae0a6e055a013',
 'tokenizer.json':'9ca9acddb6525a194ec8ac7a87f24fbba7232a9a15ffa1af0c1224fcd888e47c',
 'tokenizer_config.json':'4ec77d44f62efeb38d7e044a1db318f6a939438425312dfa333b8382dbad98df',
 'onnx/model_quantized.onnx':'ecc1a19eece6494e2963cf74f78ace35916e8d0b803168ddd41db00979f18e39'
};
const nativeFetch=self.fetch.bind(self);
self.fetch=async (url,init)=>{
 const href=new URL(url.url??url,location.href);
 if(href.origin===location.origin&&href.pathname.startsWith('/ml/'))return nativeFetch(url,init);
 const file=href.href.slice(base.length);
 if(!href.href.startsWith(base)||!Object.hasOwn(files,file))throw Error('Unexpected model resource');
 const cache=await caches.open('tm-model-'+revision).catch(()=>null);
 const response=await cache?.match(href.href)??await nativeFetch(href.href,{credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('Download failed');
 const bytes=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==files[file]){await cache?.delete(href.href);throw Error('Unexpected model bytes')}
 const verified=new Response(bytes,{headers:{'Content-Length':String(bytes.byteLength)}});
 if(cache)await cache.put(href.href,verified.clone()).catch(()=>{});
 return verified;
};
env.allowLocalModels=false;
env.useBrowserCache=false;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.wasmPaths=location.origin+'/ml/';
let generate;
self.onmessage=async({data})=>{
 try{
  if(data.type==='load'){
    generate=await pipeline('text-generation',model,{revision,device:'wasm',dtype:'q8'});
    self.postMessage({ready:true});return;
  }
  const output=await generate(data.messages,{max_new_tokens:100,do_sample:false,return_full_text:false});
  const answer=output[0].generated_text;
  const text=typeof answer==='string'?answer:answer.at(-1).content;
  if(!text?.trim())throw Error('Empty model response');
  self.postMessage({text});
 }catch(err){self.postMessage({error:String(err.message).slice(0,140)})}
};
