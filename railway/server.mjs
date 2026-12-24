import {createServer} from 'node:http';
import {handler} from './generate.mjs';

const server=createServer(async(req,res)=>{
  try{
    let size=0;
    const chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>4096){res.writeHead(413).end();return}
      chunks.push(chunk);
    }
    const request=new Request('http://localhost'+req.url,{
      method:req.method,headers:req.headers,body:size?Buffer.concat(chunks):undefined
    });
    const response=await handler(request);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(400).end()}
});
server.listen(Number(process.env.PORT||8080),'0.0.0.0');
