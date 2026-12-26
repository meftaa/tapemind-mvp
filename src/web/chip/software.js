// CPU depth buffer for WebViews with GPU rendering disabled. Reuse the same
// vertices, trackball and animation as the hardware path at lower resolution.
export function softwareRenderer(canvas,{vertices,indices}){
  const ctx=canvas.getContext('2d');
  const coords=new Int16Array(vertices.buffer);
  const normals=new Int8Array(vertices.buffer);
  const count=vertices.length/16;
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count);
  let frame,colors,depth;
  function shade(k,m,time){
    const i=k*16;
    if(vertices[i+11])return 0xffd9ff6a;
    const a=normals[i+8]/127,b=normals[i+9]/127,c=normals[i+10]/127;
    const nx=m[0]*a+m[3]*b+m[6]*c,ny=m[1]*a+m[4]*b+m[7]*c,nz=m[2]*a+m[5]*b+m[8]*c;
    const key=Math.max(0,-.38*nx+.71*ny+.6*nz),edge=Math.max(0,.81*nx+.3*ny+.5*nz);
    const metal=vertices[i+15]/255,light=.6+.32*key+.11*edge+.19*metal*ny;
    const spec=32*(1-nz)**3+20*edge**15;
    const red=Math.min(255,vertices[i+12]*light+spec)|0;
    const green=Math.min(255,vertices[i+13]*light+spec)|0;
    const blue=Math.min(255,vertices[i+14]*light+spec)|0;
    return (255<<24)|(blue<<16)|(green<<8)|red;
  }
  return (m,halfHeight,lift,floatY,time)=>{
    const w=canvas.width,h=canvas.height,scale=h/(8192*halfHeight);
    if(!frame||frame.height!==h){
      frame=ctx.createImageData(w,h);
      colors=new Uint32Array(frame.data.buffer);
      depth=new Float32Array(w*h);
    }
    colors.fill(0);depth.fill(-Infinity);
    for(let i=0;i<count;i++){
      const o=i*8,px=coords[o],py=coords[o+1]+coords[o+3]*lift,pz=coords[o+2];
      x[i]=w*.5+scale*(m[0]*px+m[3]*py+m[6]*pz);
      y[i]=h*.5*(1-floatY)-scale*(m[1]*px+m[4]*py+m[7]*pz);
      z[i]=m[2]*px+m[5]*py+m[8]*pz;
    }
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j],b=indices[j+1],c=indices[j+2];
      const ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c];
      const u=bx-ax,v=by-ay,r=cx-ax,s=cy-ay;
      const area=v*r-u*s;
      if(area<=.00001)continue;
      const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      if(left>right||top>bottom)continue;
      const dz1=(z[b]-z[a])/area,dz2=(z[c]-z[a])/area;
      let color=0;
      for(let row=top;row<=bottom;row++){
        let k=row*w+left,t1=(row-ay)*r-(left-ax)*s,t2=(left-ax)*v-(row-ay)*u;
        for(let col=left;col<=right;col++,k++,t1-=s,t2+=v){
          if(t1<0||t2<0||t1+t2>area)continue;
          const d=z[a]+t1*dz1+t2*dz2;
          if(d<=depth[k])continue;
          depth[k]=d;
          if(!color)color=shade(a,m,time);
          colors[k]=color;
        }
      }
    }
    ctx.putImageData(frame,0,0);
  };
}
