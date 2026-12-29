// A second scale of the viewer. Draw the ecliptic and shaded spheres over the
// actual galactic view, sharing its WebGL2 context and 3D noise texture.
import {quad} from './shaders.js';
import {projection,clamp} from './engine.js';

export async function unpack(file,size){
 const r=await fetch(file);
 if(!r.ok)throw Error('Cannot load '+file);
 const raw=await r.blob();
 const head=new Uint8Array(await raw.slice(0,2).arrayBuffer());
 const data=head[0]===31&&head[1]===139?await new Response(raw.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():await raw.arrayBuffer();
 if(size&&data.byteLength!==size)throw Error('Invalid '+file);
 return new Uint8Array(data);
}

const shared=`
precision highp float;
in vec2 uv;
out vec4 frag;
uniform vec2 viewport;
uniform float time;
uniform mat3 basis;
uniform float alpha;
const float PI=3.14159265359;
`;
const paths=`#version 300 es
`+shared+`
uniform float count;
uniform float focal;
uniform vec3 eye;
uniform float mask;
uniform float base;
uniform float spacing;
uniform float pathFade;
void main(){
  vec3 dir=basis*vec3((uv-.5)*viewport/focal,1.);
  float t=-eye.y/dir.y;
  vec3 p=eye+dir*t;
  float r=length(p.xz);
  float index=clamp(floor((r-base)/spacing+.5),0.,count-1.);
  float dist=abs(r-base-index*spacing);
  float delta=max(.001,fwidth(r));
  float line=(1.-smoothstep(0.,1.12,dist/delta))*.39;
  line+=exp(-dist/delta*.35)*.035;
  line*=float(t>0.)*min(1.,.62/delta)*smoothstep(.02,.22,abs(dir.y))*pathFade;
  float sky=mask*(.87+.11*dot(uv-.5,uv-.5));
  vec3 paint=vec3(.011,.021,.043)*sky+vec3(.63,.84,1.)*line;
  frag=vec4(paint,max(sky,line))*alpha;
}`;

const disc=`#version 300 es
precision highp float;
out vec2 uv;
uniform vec2 viewport;
uniform vec2 center;
uniform float span;
void main(){
 vec2 corner=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=(corner*2.-1.)*span;
 gl_Position=vec4((center+uv)/viewport*2.-1.,0.,1.);
}`;
const bodies=`#version 300 es
`+shared+`
precision highp sampler3D;
uniform sampler3D clouds;
uniform sampler2D land;
uniform float radius;
uniform float seed;
uniform float spin;
uniform float tilt;
uniform vec3 light;
uniform vec3 tint;
uniform int kind;

mat2 rotate(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
float snoise(vec3 p){return textureLod(clouds,p/64.,0.).r;}
float fbm(vec3 p){
 float w=.5,f=0.;
 for(int i=0;i<6;i++){
   f+=w*snoise(p);
   p=p.yzx*2.12+vec3(6.7,17.3,22.6);
   w*=.5;
 }
 return f;
}
vec3 surface(vec3 p,vec3 N,float lit){
  vec3 q=p*3.7+seed;
  float f=fbm(q*2.1);
  float detail=fbm(q*11.3);
  float latitude=p.y;
  if(kind==2){
    vec2 geo=vec2(.5+atan(p.x,p.z)/(2.*PI),.5-asin(clamp(p.y,-1.,1.))/PI);
    float continent=textureLod(land,geo,clamp(log2(400./radius),0.,8.)).r;
    float temp=abs(latitude)+.33*(f-.5);
    vec3 terrain=mix(vec3(.19,.32,.17),vec3(.82,.63,.39),smoothstep(.4,.69,fbm(q+8.)+.17*sin(temp*11.)));
    terrain*=.63+.75*detail;
    float sheen=pow(max(dot(N,normalize(light+vec3(0,0,1))),0.),56.);
    vec3 ocean=vec3(.025,.17,.39)+vec3(.55,.69,.79)*sheen+vec3(.03,.27,.35)*continent;
    vec3 earth=mix(ocean,terrain,continent);
    float vapor=fbm(q*2.4+vec3(f*2.5,.0,time*.009));
    vapor=smoothstep(.47,.70,vapor+.22*(detail-.5));
    earth=mix(earth,vec3(.98,.98,1.),max(smoothstep(.87,.966,temp),vapor));
    float cities=smoothstep(.71,.88,snoise(q*40.))*continent*(1.-vapor)*(1.-smoothstep(.64,.9,temp));
    return earth*lit+vec3(1.,.63,.21)*cities*max(0.,.45-lit);
  }
  if(kind==5||kind==6||kind==4){
    float w=latitude*74.+.7*sin(latitude*122.);
    float storm=0.;
    if(kind==5){
      vec2 eye=vec2((p.x-.09)*.74,p.y+.24);
      float d=length(eye);
      w+=sin(d*111.)*exp(-d*11.)*8.*max(p.z,0.);
      storm=(1.-smoothstep(.075,.132,d+.1*(detail-.48)))*max(0.,p.z);
    }
    float field=(kind==6?.45:1.)*(fbm(vec3(q.x*1.8,q.y*6.,q.z*2.))-.5);
    float belts=.52+.15*sin(w*.31+field)+.086*sin(w*2.+field*8.)+.09*sin(w*.62+field*4.)+.33*field;
    vec3 base=mix(tint*vec3(.59,.41,.32),mix(tint,vec3(1.),.63),smoothstep(.21,.69,belts));
    if(kind==4)base=tint*(.75+.32*belts+.22*(detail-.5)+.13*p.y);
    base=mix(base,vec3(.79,.32,.17)*(.82+.44*detail),storm);
    return base*(.86+.31*detail)*lit;
  }
  if(kind==7){
    float flow=fbm(q+vec3(f*.47,latitude*13.,1.6*f));
    return mix(tint*.69,vec3(1.,.95,.77),smoothstep(.25,.83,flow))*lit;
  }
  if(kind==8){
    return mix(tint*.75,vec3(.89,.94,1.),smoothstep(.45,.76,f+.16*detail))*lit;
  }
  vec3 rock=tint*(.5+f*.9+.42*(detail-.5)+.34*smoothstep(.49,.59,fbm(q)));
  if(kind==3)rock=mix(rock,vec3(.94,.86,.79),smoothstep(.87,.99,abs(latitude)+f*.053));
  return rock*lit;
}
void main(){
  vec2 p=uv/radius;
  float r=length(p);
  float px=1./max(1.,radius);
  vec3 rgb=vec3(0.);
  float a=0.;
  if(kind==0){
    vec3 hot=mix(tint,vec3(1.,.96,.91),.24);
    float angle=atan(p.y,p.x);
    float corona=fbm(vec3(cos(angle)*23.,sin(angle)*23.,time*.17+seed));
    float edge=r-1.+.13*(corona-.49);
    float fire=exp(-abs(edge)*5.)*(.35+corona*1.4)+.21*exp(-abs(edge)*1.1);
    float haze=.73*exp(-r*.51)+.12*exp(-r*.185);
    float spikes=exp(-abs(p.y)*32.)*exp(-r*.27)*.37+exp(-abs(p.x)*36.-r*.57)*.14;
    rgb=tint*(fire+haze+spikes)*(1.-smoothstep(8.,12.,r));
    if(r<1.+px){
      vec3 q=vec3(p,sqrt(max(.0,1.-r*r)));
      float spots=fbm(q*11.+vec3(0.,time*.08,0.));
      float cells=textureLod(clouds,q*1.21+.016*spots+vec3(time*.0014),0.).g;
      vec3 face=hot*(.67+.54*spots+.29*cells)+vec3(.32,.26,.2)*pow(q.z,.4);
      rgb+=face*(1.-smoothstep(1.-px,1.+px,r));
    }
    frag=vec4(rgb*alpha,0.);
    return;
  }
  vec3 ringN=vec3(-sin(tilt),cos(tilt),.085)*basis;ringN.z*=-1.;
  if(r<1.+px){
    vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
    vec3 v=basis*vec3(n.xy,-n.z);
    v.xy=rotate(-tilt)*v.xy;
    v.xz=rotate(spin)*v.xz;
    float exposure=dot(n,light);
    float diffuse=.06+1.09*pow(max(.0,exposure),.62);
    if(kind==6){
      float ray=-dot(n,ringN)/dot(light,ringN);
      float d=length(n+light*ray);
      if(ray>0.&&d>1.24&&d<2.21)diffuse*=.43;
    }
    rgb=surface(v,n,diffuse);
    a=1.-smoothstep(1.-px,1.+px,r);
    float rim=pow(1.-n.z,2.8)*(.18+.9*smoothstep(-.37,.28,exposure));
    rgb+=mix(tint,vec3(.24,.63,1.),kind==2?.92:.24)*rim;
  }else if(kind!=1){
    a=exp(-max(0.,r-1.)*36.)*.41*max(.0,dot(vec3(p,0.),light)+.22);
    rgb=kind==2?vec3(.18,.6,1.):tint;
  }
  if(kind==6){
    float z=-dot(p,ringN.xy)/(ringN.z+.00001);
    vec3 ring=vec3(p,z);
    float d=length(ring);
    if((r>=1.||z>0.)&&d<2.31&&d>1.19){
      float bands=.74+.23*sin(d*47.)+.13*sin(d*223.)+.08*sin(d*419.);
      bands*=smoothstep(1.21,1.46,d)*(1.-smoothstep(2.19,2.28,d));
      bands*=1.-.88*exp(-abs(d-1.94)*72.);
      float shade=dot(ring,light)<0.&&length(cross(ring,light))<1.?.17:1.;
      rgb=mix(rgb,vec3(.94,.79,.59)*shade,clamp(bands,0.,1.));
      a=max(a,clamp(bands,0.,1.));
    }
  }
  frag=vec4(rgb*a,a)*alpha;
}`;

const kind=['star','rock','earth','mars','ice','gas','rings','venus','ocean'];
function color(hex){
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
}

export class Worlds{
  constructor(scene){
    this.gl=scene.gl;
    this.path=scene.program(quad,paths);
    this.world=scene.program(disc,bodies);
    const gl=this.gl;
    gl.useProgram(this.world.id);gl.uniform1i(this.world.land,3);
    this.map=gl.createTexture();
    this.setMap(new Uint8Array(1),1,1);
  }
  setMap(data,w=1024,h=512){
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,this.map);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE2);
  }
  render({view,items,alpha,time,mask,fade,base,spacing,count}){
    const gl=this.gl,w=gl.canvas.width,h=gl.canvas.height;
    const {project,focal,basis}=projection(w,h,view);
    const bind=u=>{
      gl.useProgram(u.id);
      gl.uniform2f(u.viewport,w,h);
      gl.uniform1f(u.alpha,alpha);
      gl.uniform1f(u.time,time);
      gl.uniformMatrix3fv(u.basis,false,basis);
    };
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const track=this.path;
    bind(track);
    gl.uniform3fv(track.eye,view.pos);gl.uniform1f(track.focal,focal);
    gl.uniform1f(track.mask,mask);gl.uniform1f(track.count,count);
    gl.uniform1f(track.base,base);gl.uniform1f(track.spacing,spacing);gl.uniform1f(track.pathFade,fade);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const u=this.world;
    bind(u);
    const bodies=items.map(body=>({body,p:project(body.pos)})).sort((a,b)=>b.p[2]-a.p[2]);
    for(const {body,p:[x,y,z]} of bodies){
      if(z<.01)continue;
      const radius=Math.max(.9,body.radius*focal/z);
      const ext=radius*(body.kind==='star'?12:body.kind==='rings'?2.34:1.24)+2;
      if(x<-ext||x>w+ext||y<-ext||y>h+ext)continue;
      gl.uniform2f(u.center,x,h-y);gl.uniform1f(u.span,ext);
      gl.uniform1f(u.radius,radius);
      gl.uniform1f(u.alpha,alpha*(body.alpha??1));
      gl.uniform1i(u.kind,Math.max(0,kind.indexOf(body.kind)));
      gl.uniform3fv(u.tint,color(body.color));
      const len=Math.hypot(...body.pos)||1;
      const light=[0,3,6].map(i=>-(basis[i]*body.pos[0]+basis[i+1]*body.pos[1]+basis[i+2]*body.pos[2])/len);
      light[2]*=-1;
      gl.uniform3fv(u.light,light);
      gl.uniform1f(u.tilt,body.tilt??.15);gl.uniform1f(u.spin,body.spin??0);
      gl.uniform1f(u.seed,body.seed??0);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.disable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  }
}
