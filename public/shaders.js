// Lengths in kilolight-years. The camera and all the stellar populations
// share a coordinate system with the galactic nucleus at the origin.
const common=`
precision highp float;
precision highp sampler3D;
uniform vec3 eye;
uniform mat3 camera;
uniform vec2 screen;
uniform float focal;
uniform float build;
uniform vec3 source;

uniform float gain;
uniform sampler2D field;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float phase(vec3 p){return log2(1.+length(p-source)*1.2)*.132;}
float sq(float a){return a*a;}
float heightAt(vec2 p){
  return .00068*max(0.,length(p)-22.)*p.x+.052*sin(.38*p.y+.2*p.x);
}
`;
export const quad=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
export const disk=`#version 300 es
`+common+`
uniform sampler3D clouds;
uniform float budget;
in vec2 uv;
out vec4 color;
vec3 develop(vec3 c){
  vec3 y=max(vec3(0.),c*gain);
  return pow(1.-exp(-y/(1.+.17*y)),vec3(.675));
}
float warp(float t){
  return t*(.225+.775*t*t);
}
void main(){
  vec2 xy=(uv-.5)*screen/focal;
  vec3 ray=normalize(camera*vec3(xy,1.));
  
  vec3 inv=1./(ray+1.e-7);
  vec3 a=(vec3(-58.,-12.,-58.)-eye)*inv;
  vec3 b=(vec3(58.,12.,58.)-eye)*inv;
  vec3 ta=min(a,b),tb=max(a,b);
  float lo=max(max(0.,ta.x),max(ta.y,ta.z)),hi=min(tb.x,min(tb.y,tb.z));
  vec3 dustTint=vec3(.54,.27,.16);
  float opacity=1.;
  vec3 light=vec3(0.);
  if(lo<hi){
    float path=hi-lo;
    float u0=clamp((-eye.y*inv.y-lo)/path,.015,.985);
    float forward=smoothstep(1.,12.,path*abs(ray.y));
    float geocentric=1.-smoothstep(0.,28.,lo);
    float stagger=hash(gl_FragCoord.xy);
    float n=max(6.,floor(budget*clamp(path*.04,.21,1.)));
    float prev=0.;
    for(int i=0;i<768;i++){
      if(float(i)>=n||opacity<.003)break;
      float t=(float(i)+1.)/n;
      float q=t<u0?u0-u0*warp((u0-t)/u0):u0+(1.-u0)*warp((t-u0)/(1.-u0));
      float edge=mix(t*(1.-geocentric*.51*(1.-t)),q,forward);
      float ds=(edge-prev)*path;
      float dist=lo+prev*path+ds*stagger;
      prev=edge;
      vec3 p=eye+ray*dist;
      float r=length(p.xz);
      if(r>57.99)continue;
      float H=p.y-heightAt(p.xz);
      float h=abs(H);
      if(h>4.8-r*.035&&r>23.)continue;
      vec4 m=textureLod(field,p.xz/116.+.5,0.);
      m*=m;
      vec3 c=textureLod(clouds,p*.101,0.).xyz-.5;
      vec3 e=textureLod(clouds,p*.486+.047*c,0.).xyz-.5;
      float lumpy=exp2(dot(c+e*.54,vec3(1.83,1.23,.86)));
      float cloudH=abs(H+.42*c.y+.16*e.x);
      float lane=cloudH;
      if(dist<48.){
        vec3 fm=textureLod(clouds,p*.032+.013*c,0.).xyz-.5;
        float nearby=1.-smoothstep(34.,48.,dist);
        lane=mix(lane,abs(H+.92*fm.y+.54*c.y+.29*e.x+.18*fm.z),nearby);
        lumpy*=exp2(nearby*dot(fm,vec3(1.3,2.,1.)));
      }
      float gas=exp(-cloudH*5.1);
      float tau=ds*(m.g*9.5*exp(-lane*5.8)*lumpy*(.055+.945*smoothstep(0.,6.,dist))+.011*exp(-h*1.04));
      float tr=exp(-tau);
      float tendril=exp2(1.26*c.x+.93*e.z);
      float old=m.a*exp(-h*1.27)*tendril;
      float young=m.r*exp(-cloudH*3.68)*lumpy;
      float hii=m.b*gas*tendril;
      vec2 bar=mat2(.866,-.5,.5,.866)*p.xz;
      float ellipse=sq(bar.x/3.1)+sq(bar.y/11.9)+sq(p.y/1.94);
      float disc=dot(p.xz,p.xz);
      float radius=sqrt(disc+p.y*p.y*2.2);
      float nucleus=.53*exp(-ellipse)+.81*exp(-radius*.37)+9.3*exp(-radius*2.34);
      nucleus*=1.-smoothstep(18.,23.,r);
      vec3 shine=vec3(1.,.61,.309)*nucleus*(.79+.21*tendril)
        +mix(vec3(1.,.62,.39),vec3(.66,.68,1.),smoothstep(6.,29.,r))*old*.36
        +vec3(.17,.51,1.)*young*2.36+vec3(1.,.046,.15)*hii*3.62;
      shine+=dustTint*gas*m.g*.027;
      shine*=.014+.986*smoothstep(0.,10.,dist);
      shine+=vec3(.23,.56,1.)*young*.29*smoothstep(0.,3.,dist);
      shine+=vec3(1.,.64,.28)*nucleus*.5*exp(-dist*.33);
      shine*=1.-smoothstep(2.9,4.6,h+.035*r)*smoothstep(16.,23.,r);
      if(build<1.){
        float d=build-phase(p)-c.z*.044;
        float mask=smoothstep(-.045,.045,d);
        float rim=exp(-abs(d)*18.);
        shine=mix(shine,vec3(.11,1.31,2.45)*dot(shine,vec3(.55,.74,.52)),rim)*mask;
        tr=mix(1.,tr,mask);
      }
      // Extinction preferentially removes shorter wavelengths.
      vec3 absorb=vec3(pow(max(.005,opacity),.71),opacity,opacity*sqrt(opacity));
      light+=absorb*shine*ds*(.5+.5*tr);
      opacity*=tr;
    }
  }
  float approach=length(eye);
  vec3 sky=vec3(.002,.0044,.010)*(1.1-.65*dot(uv-.5,uv-.5));
  float facing=max(0.,dot(ray,normalize(-eye+vec3(.0001))));
  float angle=length(cross(ray,eye));
  vec3 glow=vec3(1.,.51,.21)*(.12*exp(-angle*.096)+.02*exp(-angle*.052))*facing;
  glow*=smoothstep(25.,75.,approach)*smoothstep(.5,1.,build);
  vec3 rgb=develop(max(vec3(0.),sky+light*mix(.12,1.,smoothstep(2.,18.,approach))+glow));
  color=vec4(rgb,opacity);
}`;
export const finish=`#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 pixel;
in vec2 uv;
out vec4 frag;
vec3 avg(float r){
  vec2 p=pixel*r;
  return .25*(texture(scene,uv+p).rgb+texture(scene,uv-p).rgb+
    texture(scene,uv+p*vec2(-1,1)).rgb+texture(scene,uv+p*vec2(1,-1)).rgb);
}
void main(){
  vec3 c=texture(scene,uv).rgb;
  vec3 a=avg(1.1), b=avg(3.3);
  vec3 end=max(vec3(0.),c+.32*(c-a)+.115*(a-b));
  frag=vec4(end*(1.-.39*dot(uv-.5,uv-.5)),1.);
}`;
export const starV=`#version 300 es
`+common+`
layout(location=0) in vec3 xyz;
layout(location=1) in vec3 info;
uniform sampler2D scene;
uniform float scale;
out vec3 col;
out float weight;
out float rays;
void main(){
  vec3 world=xyz;
  float rnd=hash(xyz.xy*17.12);
  float kind=info.z;
  float horizon=1.;
  float pulse=0.;
  if(build<1.&&kind<2.5){
    float delay=phase(xyz)+.14*(rnd-.5);
    float readiness=build-delay;
    horizon=smoothstep(-.084,.006,readiness);
    pulse=exp(-abs(readiness)*25.);
    float rise=1.-smoothstep(-.10,.138,readiness);
    float distanceFromSun=length(xyz-source);
    vec3 spread=vec3((rnd-.5)*.46,(.13+rnd*.56)*sign(xyz.y),.052);
    world+=rise*spread*min(25.,distanceFromSun);
    pulse=max(.65*rise,pulse);
  }
  vec3 rel=world-eye;
  if(kind>2.5)rel=world;
  vec3 p=rel*camera;
  if(p.z<.00005||horizon<=0.){
    gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;
  }
  vec2 clip=p.xy*focal/(p.z*screen)*2.;
  gl_Position=vec4(clip,0.,1.);
  if(any(greaterThan(abs(clip),vec2(1.28)))){gl_PointSize=1.;return;}
  float d=length(rel);
  float trans=textureLod(scene,clip*.5+.5,0.).a;
  float lum=info.x;
  float hue=info.y;
  float atten;
  if(kind<.5){
    // A distribution of synthetic supergiants and knots across the disk.
    float m=clamp(pow(135./max(.001,d),.65),.5,18.);
    float farFade=smoothstep(-4.,15.,d-length(eye)+12.);
    atten=mix(1.,max(.024,trans),farFade*.86);
    atten=mix(mix(1.,max(.006,trans),smoothstep(0.,27.,d)),atten,smoothstep(45.,65.,length(eye)));
    lum=lum*m/(1.+.056*m)*mix(.77,1.36,smoothstep(8.,86.,d));
  }else if(kind<1.5){
    // Absolute V -> apparent magnitude at the observer.
    float apparent=lum+5.*log2(max(.00001,d)*30.6601)*.30103;
    lum=clamp(exp2(-.49*(apparent-1.2)),.002,3.);
    lum*=1.28;atten=1.-smoothstep(1.3,4.2,length(eye-vec3(0.,.02,26.6)));
  }else if(kind<2.5){
    lum=1.5;atten=1.-smoothstep(35.,88.,d);atten*=smoothstep(.0001,.002,d);
  }else{
    lum*=2.05;atten=trans*(.22+.78*smoothstep(.05,.5,build));
  }
  vec3 tint=mix(vec3(.28,.55,1.),vec3(.94,.96,1.),smoothstep(-.32,.37,hue));
  tint=mix(tint,vec3(1.,.51,.16),smoothstep(.42,1.65,hue));
  float power=min(4.,lum*atten);
  float size=.65+2.8*sqrt(power)+9.*min(1.6,power)+12.*pow(min(1.,power),2.);
  size*=1.+pulse*1.1;
  float point=clamp(size*scale,1.,228.);
  gl_PointSize=point;
  rays=smoothstep(.43,1.3,power);
  weight=clamp(1.4+1.97*power*5.,2.,16.);
  col=mix(tint,vec3(.21,.87,1.),min(1.,pulse*1.38))*pow(power,.79)*(.91+1.74*pulse)*horizon*gain;
}`;
export const starF=`#version 300 es
precision highp float;
in vec3 col;
in float weight;
in float rays;
out vec4 frag;
void main(){
  vec2 d=(gl_PointCoord-.5)*2.;
  float r=length(d);
  if(r>1.)discard;
  float s=r*weight;
  float gaussian=exp(-s*s*1.36);
  float spikes=exp(-min(abs(d.x),abs(d.y))*47.-r*5.)*rays;
  float glow=.27*exp(-s*.78)+.085*exp(-s*.23);
  frag=vec4(col*(gaussian+glow+.77*spikes)*(1.-smoothstep(.73,1.,r)),0.);
}`;
