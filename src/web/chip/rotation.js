// Unit quaternions in [x, y, z, w] order. Apply screen-space rotations
// to the current orientation, without imposing an up axis or polar stops.
export function rotate(q,x,y,z){
  const length=Math.hypot(x,y,z);
  if(!length)return q;
  const s=Math.sin(length/2)/length, w=Math.cos(length/2);
  x*=s; y*=s; z*=s;
  const [a,b,c,d]=q;
  const r=[w*a+x*d+y*c-z*b, w*b+y*d+z*a-x*c,
    w*c+z*d+x*b-y*a, w*d-x*a-y*b-z*c];
  const norm=Math.hypot(...r);
  return r.map(v=>v/norm);
}

// Reproduce the Blender orthographic camera, 30° azimuth and 37° elevation.
export const home=rotate(rotate([0,0,0,1],0,-Math.PI/6,0),37*Math.PI/180,0,0);

export function drag(q,dx,dy,offsetX,offsetY,height){
  const angularScale=Math.PI/height;
  // Dragging around the rim rolls the package about the viewing direction.
  // A radial stroke through the centre produces a pure tumble.
  const u=offsetX/height, v=offsetY/height;
  const roll=2*(v*dx-u*dy);
  return rotate(q,dy*angularScale,dx*angularScale,roll*angularScale);
}

export function matrix([x,y,z,w]){
  return [
    1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),
    2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),
    2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)
  ];
}

// Fit the contacts in the viewport, including when the chip stands on end.
export function halfHeight(m){
  const t=Math.abs(m[4]);
  const traces=4.74*Math.hypot(m[1],m[7])+.68*t;
  const lid=2.24*(Math.abs(m[1])+Math.abs(m[7]))+1.72*t;
  return Math.max(10.3/3,traces*1.035,lid*1.035);
}
