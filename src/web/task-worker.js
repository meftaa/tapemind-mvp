import {jobs} from './coordination.js';
self.onmessage=async ({data})=>{
  try{
    if(!Object.hasOwn(jobs,data.job))throw Error();
    self.postMessage({ok:true,value:await jobs[data.job](data.input)});
  }catch{self.postMessage({ok:false})}
};
