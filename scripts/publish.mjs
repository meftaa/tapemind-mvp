// Build only browser assets. Keep dependencies, tools and review records outside the public folder.
import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('public',{recursive:true});
for (const path of ['src','examples','fixtures','allowlist','docs/role-matrix.json','docs/CLOCK_REVIEW.md','docs/FACTORY_RECHECK.md','LICENSE']) {
  cpSync(path,'public/'+path,{recursive:true});
}
const base='node_modules/@huggingface/transformers/';
mkdirSync('public/ml',{recursive:true});
for(const filename of ['transformers.min.js','ort-wasm-simd-threaded.jsep.wasm','ort-wasm-simd-threaded.jsep.mjs']){
  cpSync(base+'dist/'+filename,'public/ml/'+filename);
}
cpSync(base+'LICENSE','public/ml/transformers-LICENSE.txt');
cpSync('node_modules/onnxruntime-web/README.md','public/ml/onnx-README.md');
