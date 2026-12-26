// Run from a clean checkout. Never publish source directories or arbitrary build inputs.
import {checkAssets} from './check-assets.mjs';
import {cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {handleOsApi} from '../src/os/web-api.js';
const {build,transform}=createRequire(new URL('../.build-tools/package.json',import.meta.url))('esbuild');
const read=p=>readFileSync(p,'utf8');
const write=(p,data)=>writeFileSync('public/'+p,data);
mkdirSync('public',{recursive:true});
if(readdirSync('public').length) throw Error('Use a clean publish directory');
for(const dir of ['assets','workbench','ml','.well-known']) mkdirSync('public/'+dir);
const rewrite=s=>s
  .replace("'/src/web/' + (target ? 'index' : 'studio') + '.html?lang='","(target ? '/workbench/' : '/') + '?lang='")
  .replaceAll('/src/web/index.html','/workbench/')
  .replaceAll('/src/web/studio.html','/')
  .replace(/\/src\/web\/wallet(?:-testnet)?\.html/g,'/#wallet')
  .replaceAll('/src/web/','/assets/')
  .replaceAll('/api/os/overview','/assets/summary.json')
  .replaceAll('/api/os/roles','/assets/roles.json')
  .replaceAll('BSC reads available · External actions disabled','Sandbox · External actions disabled')
  .replaceAll('可读取 BSC · 外部操作已禁用','沙盒 · 外部操作已禁用');
const studio=rewrite(read('src/web/studio.html')).replace('<a href="/#wallet">View wallet release status ↗</a>','<p>Wallet connections and signing paused.</p>');
const bench=rewrite(read('src/web/index.html')).replace('<main id="main">','<main id="main"><p>Public demo · Private OS workflows require the local workbench.</p>');
if(/^[a-f0-9]{40}$/.test(process.env.COMMIT_REF||''))write('assets/revision.txt',process.env.COMMIT_REF);
write('index.html',studio);
write('workbench/index.html',bench);
// Include only the reviewed setup steps, even when previewing an unpublished branch.
const setup=read('docs/OS_RUNTIME.md').split('## Local workbench setup\n')[1]?.split('\n## ')[0];
if(!setup?.includes('npm start'))throw Error('Missing workbench setup instructions');
write('workbench/local-workbench-setup.txt',setup.trim()+'\n');
write('404.html','<!doctype html><title>Not found</title><h1>404</h1><a href="/">TapeMind</a>');
for(const [,file] of (studio+bench).matchAll(/href="\/assets\/([\w-]+\.css)"/g)){
  write('assets/'+file,(await transform(rewrite(read('src/web/'+file)),{loader:'css',minify:true})).code);
}
for(const file of ['mark.svg','trace.svg','forge.webp','forge.webm','parallel-agents.webp'])cpSync('src/web/'+file,'public/assets/'+file);
mkdirSync('public/assets/chip');
for(const file of ['tapemind-chip.css','board.webp','core.webp','lid.webp','traces.webp','processor.bin']){
  cpSync('src/web/chip/'+file,'public/assets/chip/'+file);
}
for(const file of ['examples/specs/spend-cap.json','LICENSE'])cpSync(file,'public/'+file);
cpSync('security.txt','public/.well-known/security.txt');
const {body:{roles}}=await handleOsApi('/api/os/roles');
const {body:{environment,liveActions,counts}}=await handleOsApi('/api/os/overview');
if(environment!=='sandbox'||liveActions!=='DISABLED'||roles.length!==counts.roles) throw Error('Unexpected demo state');
write('assets/summary.json',JSON.stringify({publicDemo:true,environment,liveActions,counts:{roles:roles.length,byMode:counts.byMode}}));
write('assets/roles.json',JSON.stringify({roles:roles.map(({id,key,name,mode,purpose,gate,priority})=>({publicDemo:true,id,key,name,mode,purpose,priority,gate:{home:gate.home}}))}));
const options={target:'es2022',minify:true,legalComments:'none',sourcemap:false};
const {metafile}=await build({...options,entryPoints:['studio','shell','app','task-worker'].map(n=>'src/web/'+n+'.js'),
  outdir:'public/assets',platform:'browser',format:'esm',bundle:true,splitting:true,metafile:true,
  define:{'import.meta.env':'{"PUBLIC_DEMO":true}'},external:['node:*'],
  plugins:[{name:'public-paths',setup(api){
    api.onLoad({filter:/[\\/]src[\\/]web[\\/].*\.js$/},({path})=>({contents:rewrite(read(path)),loader:'js'}));
  }}]});
if(Object.keys(metafile.inputs).some(p=>p.includes('src/wallet/')||p.includes('src/web/wallet')))throw Error('Unexpected wallet import');
write('assets/welcome.js',(await transform(read('src/web/welcome.js'),{...options,format:'iife'})).code);
mkdirSync('.build-output',{recursive:true});
writeFileSync('.build-output/language-worker.js',(await transform(read('src/web/language-worker.js'),{...options,format:'esm'})).code);
const base='node_modules/@huggingface/transformers/';
for(const file of ['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm']){
  const path=base+'dist/'+file;
  if(file.endsWith('.wasm'))cpSync(path,'public/ml/'+file);
  else write('ml/'+file,read(path).replace(/\/\/# sourceMappingURL=.*$/gm,''));
}
cpSync(base+'LICENSE','public/ml/transformers-LICENSE.txt');
cpSync('node_modules/onnxruntime-web/README.md','public/ml/onnx-README.md');
for(const p of readdirSync('public',{recursive:true})){
  if(/^src[\\/]|\.map$/.test(p))throw Error('Unexpected asset '+p);
  if(/\.(css|html|js)$/.test(p)&&!p.startsWith('ml')&&read('public/'+p).includes('/src/web/'))throw Error('Legacy path in '+p);
}
checkAssets("public");
