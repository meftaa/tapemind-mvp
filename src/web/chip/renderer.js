// Single indexed draw of the four Blender layers. All positions are relative
// to the original camera target. Each vertex carries its own vertical travel.
export async function loadMesh(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('Processor asset unavailable');
  let data=await response.arrayBuffer();
  if(new Uint8Array(data)[0]===31){
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    data=await new Response(stream).arrayBuffer();
  }
  return unpackMesh(data);
}

export function unpackMesh(data){
  const [magic,count,size]=new Uint32Array(data,0,3);
  if(magic!==0x36334d54||12+count*16+size*2!==data.byteLength||size%3)throw Error('Invalid processor mesh');
  const packed=new Uint8Array(data,12,count*16);
  // The compressed file groups like bytes for better gzip compression.
  const vertices=new Uint8Array(packed.length);
  for(let j=0;j<16;j++){
    const start=j*count;
    for(let i=0;i<count;i++)vertices[i*16+j]=packed[start+i];
  }
  const deltas=new Int16Array(data,12+count*16,size);
  const indices=new Uint32Array(size);
  for(let i=0,index=0;i<size;i++){
    index+=deltas[i];
    if(index<0||index>=count)throw Error('Invalid processor index');
    indices[i]=index;
  }
  return {vertices,indices};
}

const vertex=`#version 300 es
layout(location=0) in vec4 xyzLift;
layout(location=1) in vec4 normalGlow;
layout(location=2) in vec4 colorMetal;
uniform mat3 orientation;
uniform vec3 frame;
out vec3 normal;
out vec4 surface;
out vec3 local;
out float glow;
void main(){
  local=xyzLift.xyz/4096.;
  vec3 p=local;
  p.y+=xyzLift.w*frame.y/4096.;
  vec3 view=orientation*p;
  gl_Position=vec4(view.x/(1.5*frame.x),view.y/frame.x+frame.z,-view.z/8.,1.);
  normal=orientation*normalGlow.xyz;
  surface=colorMetal;
  glow=normalGlow.w;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 normal;
in vec4 surface;
in float glow;
in vec3 local;
uniform float seconds;
uniform sampler2D relief;
out vec4 result;
void main(){
  vec3 n=normalize(normal);
  float metal=surface.a;
  float top=max(0.,dot(n,normalize(vec3(-.45,.85,.72))));
  float edge=max(0.,dot(n,normalize(vec3(.8,.3,.5))));
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float strip=pow(max(0.,dot(r,normalize(vec3(.1,.88,-.43)))),8.);
  float rim=pow(1.-max(0.,n.z),3.);
  float softbox=.6+.18*r.y+.35*strip+.27*smoothstep(.82,.95,abs(r.x));
  vec3 diffuse=surface.rgb*(.60+.32*top+.11*edge);
  vec3 polished=surface.rgb*(softbox+.15*top+.08*edge);
  vec3 c=mix(diffuse,polished,metal);
  c+=vec3(.8,.94,1.)*(.085*strip+.18*rim+.032*pow(edge,20.));
  float radius=max(abs(local.x),abs(local.z));
  if(local.y>.76 && local.y<.782 && surface.b>.90){
    float shadow=texture(relief,local.xz/4.46+vec2(.491,.489)).a;
    c*=1.-.36*shadow;
    c*=.98+.017*local.x-.014*local.z;
  }
  if(radius>2.56){
    float lane=abs(local.x)>abs(local.z)?local.z:local.x;
    float wave=fract(radius*.62+seconds*.74+floor(lane/.38+.5)*.31);
    c=mix(c,vec3(.06,1.,.77),.95*smoothstep(.90,1.,wave));
  }
  c=mix(c,vec3(.42,1.,.85),glow);
  result=vec4(mix(c,vec3(.55,.68,.69),.055),1.);
}`;

// Project the raised emblem onto the lid once, in object space. The soft
// contact shadow then follows the package through every rotation.
function reliefMap(vertices,indices){
  const mask=document.createElement('canvas');
  mask.width=mask.height=384;
  const ctx=mask.getContext('2d'), pos=new Int16Array(vertices.buffer);
  const scale=384/(4096*4.46);
  ctx.beginPath();
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*8,b=indices[i+1]*8,c=indices[i+2]*8;
    if(Math.min(pos[a+1],pos[b+1],pos[c+1])<.84*4096)continue;
    ctx.moveTo(192+scale*pos[a],192+scale*pos[a+2]);
    ctx.lineTo(192+scale*pos[b],192+scale*pos[b+2]);
    ctx.lineTo(192+scale*pos[c],192+scale*pos[c+2]);
    ctx.closePath();
  }
  ctx.filter='blur(6px)';
  ctx.fill();
  return mask;
}

export function gpuRenderer(gl,{vertices,indices}){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,reliefMap(vertices,indices));
  function buffer(target,data){
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER,vertices);
  buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  // 16-byte stride: four signed shorts, four signed bytes and four unsigned bytes.
  gl.vertexAttribPointer(0,4,gl.SHORT,false,16,0);
  gl.vertexAttribPointer(1,4,gl.BYTE,true,16,8);
  gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,16,12);
  for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);
  const orientation=gl.getUniformLocation(program,'orientation');
  const frame=gl.getUniformLocation(program,'frame');
  const seconds=gl.getUniformLocation(program,'seconds');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  return (m,height,lift,floatY,time)=>{
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(orientation,false,m);
    gl.uniform3f(frame,height,lift,floatY);
    gl.uniform1f(seconds,time);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
  };
}
