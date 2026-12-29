import {disk,quad,finish,starV,starF} from './shaders.js';
const SIDE=1536;
export const SUN=[0,.02,26.6];
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const ease=t=>t*t*(3-2*t);
export const mix=(a,b,t)=>a+(b-a)*t;
export const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
export const length=v=>Math.hypot(...v);
export const diff=(v,u)=>v.map((x,i)=>x-u[i]);
export function axes(yaw,pitch,roll=0){
 const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.sin(pitch),d=Math.cos(pitch);
 const sx=Math.sin(roll),cx=Math.cos(roll);
 const x=[b,0,-a],y=[-a*c,d,-b*c];
 return [...x.map((v,i)=>v*cx+y[i]*sx),...y.map((v,i)=>v*cx-x[i]*sx),-a*d,-c,-b*d];
}
export function look(pos,aim=[0,0,0],fov=1,roll=0){
 const [x,y,z]=diff(pos,aim);
 return {pos,yaw:Math.atan2(x,z),pitch:Math.atan2(y,Math.hypot(x,z)),fov,roll};
}
export function orbit(dist,yaw,pitch,fov=1.94,roll=0){
 return {pos:axes(yaw,pitch).slice(6).map(a=>-a*dist),yaw,pitch,fov,roll};
}
export function projection(w,h,s){
 const basis=axes(s.yaw,s.pitch,s.roll);
 const focal=s.fov*Math.min(h,w*.625);
 const dot=(p,n)=>p[0]*basis[n]+p[1]*basis[n+1]+p[2]*basis[n+2];
 const project=point=>{
  const p=diff(point,s.pos), z=dot(p,6);
  return [w*.5+dot(p,0)*focal/z,h*.5-dot(p,3)*focal/z,z];
 };
 return {focal,basis,project};
}
export function rng(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
function scatter(field,local,limit=355000){
 const rnd=rng(66114), normal=()=>rnd()+rnd()+rnd()+rnd()-2;
 const n=local.length/5;
 const all=new Float32Array((n+limit+11001)*6);
 let count=0;
 function add(x,y,z,mag,hue,type){
  const i=count++*6;
  all[i]=x;all[i+1]=y;all[i+2]=z;all[i+3]=mag;all[i+4]=hue;all[i+5]=type;
 }
 for(let i=0;i<local.length;i+=5)
   add(-local[i],SUN[1]+local[i+1],SUN[2]+local[i+2],local[i+3],local[i+4],1);
 add(...SUN,1,.9,2);
 // A sparse background beyond the main galaxy.
 for(let i=0;i<11000;i++){
  const angle=rnd()*Math.PI*2, y=rnd()*2-1,h=Math.sqrt(1-y*y);
  add(h*Math.cos(angle),y,h*Math.sin(angle),.058+.39*rnd()**6+.99*rnd()**176,rnd()*1.46-.26,3);
 }
 const start=count;
 let x,z,clump=0,young=0;
 while(count-start<limit){
  if(clump>0){
    clump--; x+=normal()*.19;z+=normal()*.19;
  }else{
    const ix=Math.floor(rnd()*SIDE),iz=Math.floor(rnd()*SIDE);
    const idx=(iz*SIDE+ix)*4;
    x=116*((ix+rnd())/SIDE-.5); z=116*((iz+rnd())/SIDE-.5);
    const w=field[idx+3]/255,blue=field[idx]/255,ion=field[idx+2]/255;
    if(rnd()>.82*w*w+.75*blue*blue+.57*ion*ion)continue;
    young=rnd()<(blue*blue+.5*ion)/(blue*blue+w*w*.44+.5*ion+.001)?1:0;
    if(young&&rnd()<.16)clump=Math.floor(27*rnd()**3);
  }
  const height=.00068*Math.max(0,Math.hypot(x,z)-22)*x+.052*Math.sin(.38*z+.2*x);
  const y=height+normal()*(young?.74:1.65)*(rnd()<.014?4.4:1);
  const m=(.006+.073*rnd()**3+.167*rnd()**17+.93*rnd()**490)*(young?1:.62);
  add(x,y,z,m,young?-.29+rnd()*.72:.26+rnd()*1.4,0);
 }
 return {data:all,fixed:start};
}
export async function load(){
 const [f,l]=await Promise.all(['disk.gz','local.bin'].map(async url=>{
  const res=await fetch(url);
  if(!res.ok)throw Error('Missing '+url);
  return res.blob()
 }));
 const raw=f.size===SIDE*SIDE*4?await f.arrayBuffer():await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(raw.byteLength!==SIDE*SIDE*4)throw Error('Bad volume');
 return {field:new Uint8Array(raw),stars:new Float32Array(await l.arrayBuffer())};
}
export class Galaxy{
 constructor(canvas,data){
  this.canvas=canvas;
  const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,stencil:false,depth:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  function program(v,f){
   const p=gl.createProgram();
   for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);gl.deleteShader(s);
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   const u={id:p};
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const key=gl.getActiveUniform(p,i).name;u[key]=gl.getUniformLocation(p,key);
   }
   gl.useProgram(p);
   for(const [key,unit] of [['field',0],['clouds',1],['scene',2]])if(u[key])gl.uniform1i(u[key],unit);
   return u;
  }
  this.program=program;
  this.volume=program(quad,disk);this.screen=program(quad,finish);this.stars=program(starV,starF);
  function tex(unit,kind=gl.TEXTURE_2D){
   gl.activeTexture(gl.TEXTURE0+unit);
   const t=gl.createTexture();gl.bindTexture(kind,t);
   gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   if(kind===gl.TEXTURE_2D)for(const a of [gl.TEXTURE_WRAP_R,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_S])if(a!==gl.TEXTURE_WRAP_R)gl.texParameteri(kind,a,gl.CLAMP_TO_EDGE);
   return t;
  }
  this.plane=tex(0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,SIDE,SIDE,0,gl.RGBA,gl.UNSIGNED_BYTE,data.field);
  const rnd=rng(47),noise=new Uint8Array(64**3*4);
  for(let i=0;i<noise.length;i++)noise[i]=rnd()*256;
  this.noise=tex(1,gl.TEXTURE_3D);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,64,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  this.view=tex(2);
  this.frame=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.view,0);
  const {data:cloud,fixed}=scatter(data.field,data.stars);
  this.count=cloud.length/6;this.fixed=fixed;
  this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,cloud,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}
  gl.bindVertexArray(null);
 }
 render(s,{scale=1,budget=190,points=1}={}){
  const gl=this.gl, W=this.canvas.width,H=this.canvas.height;
  const {basis,focal}=projection(W,H,s);
  const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
  if(w!==this.w||h!==this.h){
   this.w=w;this.h=h;
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  const uniforms=u=>{
   gl.useProgram(u.id);
   gl.uniform2f(u.screen,W,H);gl.uniform1f(u.focal,focal);
   gl.uniform3fv(u.eye,s.pos);gl.uniformMatrix3fv(u.camera,false,basis);
   gl.uniform1f(u.build,s.build??1);gl.uniform1f(u.gain,u===this.stars?1:s.gain??1);
   gl.uniform3fv(u.source,s.source||SUN);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);gl.viewport(0,0,w,h);
  uniforms(this.volume);gl.uniform1f(this.volume.budget,budget);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
  gl.useProgram(this.screen.id);gl.uniform2f(this.screen.pixel,1/w,1/h);gl.drawArrays(gl.TRIANGLES,0,3);
  if(points){
   uniforms(this.stars);
   gl.uniform1f(this.stars.scale,clamp(Math.pow(Math.min(W*.8,H)/990,.84),.66,2.76));
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
   gl.bindVertexArray(this.vao);
   gl.drawArrays(gl.POINTS,0,this.fixed+Math.floor((this.count-this.fixed)*points));
   gl.bindVertexArray(null);gl.disable(gl.BLEND);
  }
 }
}
