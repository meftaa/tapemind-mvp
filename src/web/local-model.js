export async function loadLocalModel(multilingual=false){
 const engine=new Worker('/api/language-worker.js'+(multilingual?'?model=qwen':''),{type:'module'});
 let active=false;
 function request(payload){
   if(active)return Promise.reject(Error('Busy'));
   active=true;
   return new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>{engine.terminate();fail('Timed out')},300000);
     function finish(){active=false;clearTimeout(timeout)}
     function fail(message){finish();reject(Error(message))}
     engine.onerror=()=>fail('Browser worker unavailable');
     engine.onmessage=({data})=>{
       if(data.error){if(payload.type==='load')console.error('Model loading failed',data.error);return fail(data.error)}
       finish();resolve(data.text??data.ready);
     };
     engine.postMessage(payload);
   });
 }
 try{await request({type:'load'})}catch(e){engine.terminate();throw e}
 return {
   close(){engine.terminate()},
   async answer(question,lang){
     const language={zh:'Simplified Chinese',en:'English',bn:'Bengali'}[lang]||'English';
     return request({messages:[
       {role:'system',content:'You are a circuit tutor. Answer questions about electronics, logic and TapeMind in '+language+'. Use a short explanation and a concrete example if helpful. Never request credentials. TapeMind Builder wires NAND gates in 2D and 3D and verifies truth tables.'},
       {role:'user',content:question}
     ]});
   },
   async create(){
     let history=[];
     return {
       destroy(){history=[]},
       async prompt(prompt){
         let content=prompt;
         if(prompt.startsWith('{')){
           const {design,question,last,language}=JSON.parse(prompt);
           content='Circuit: '+design.inputs+' inputs, '+design.gates.length+' NAND gates.'+(last?' Output bits: '+last.bits:'')+' Answer in '+language+'. '+question;
         }
         const turn={role:'user',content:content.slice(0,1200)};
         const text=await request({messages:[{role:'system',content:'Explain digital logic clearly. Use the supplied facts. Be concise.'},...history.slice(-4),turn]});
         history=[...history.slice(-2),turn,{role:'assistant',content:text}];
         return text;
       }
     };
   }
 };
}
