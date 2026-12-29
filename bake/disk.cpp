// Face-on source fields in the Galactic plane. Each channel controls a
// separate 3D population in the shader. Coordinates in thousands of ly.
#include <cmath>
#include <algorithm>
#include <random>
#include <cstdio>
#include <vector>
#include <cstdint>
using namespace std;
constexpr int N=1536, M=512;
constexpr float pi=3.14159265f;
float tex[M*M];
inline float sat(float t){return clamp(t,0.f,1.f);}
inline float curve(float t){return t*t*(3-2*t);}
inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline float smooth(float a,float b,float t){return curve(sat((t-a)/(b-a)));}
inline float g(float x){return expf(-x*x);}
inline float h(float x,float y){return sqrtf(x*x+y*y);}
inline float val(int i,int j){return tex[(j&(M-1))*M+(i&(M-1))];}
inline float noise(float x,float y){
 int i=floorf(x),j=floorf(y);
 float u=curve(x-i),v=curve(y-j);
 return mix(mix(val(i,j),val(i+1,j),u),mix(val(i,j+1),val(i+1,j+1),u),v);
}
float fb(float x,float y,int oct=6){
 float s=0,w=1;
 while(oct--){
  s+=w*noise(x,y);
  float u=x;
  x=1.78f*u-1.11f*y+71.f;y=1.11f*u+1.78f*y-38.f;
  w*=.61f;
 }
 return s;
}
float twist(float x,float y,float phase,float pitch){
 return logf(max(.01f,h(x,y))/phase)/pitch-atan2f(x,y);
}
float wrap(float a){return remainderf(a,pi*2);}
struct Color{unsigned char young,dust,hydrogen,old;};
unsigned char encode(float s){return roundf(255*sqrtf(sat(s)));}
int main(){
 mt19937 rnd(94321);for(auto &v:tex)v=float(rnd())/2147483648.f-1.f;
 vector<Color> data(N*N);
 #pragma omp parallel for
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){
  const float x=((i+.5f)/N-.5f)*116.f,z=((j+.5f)/N-.5f)*116.f;
  const float r=h(x,z);
  if(r>57.8f)continue;
  float p=fb(x*.22f,z*.22f),q=fb(x*.22f-40,z*.22f+8);
  float a=x+.47f*p,b=z+.47f*q;
  float warp=fb(a*.56f,b*.56f,5);
  float t=atan2f(a,b),d=h(a,b);
  // Winding, slightly asymmetric tracks and their offset dust lanes.
  float phase=twist(a,b,22.2f,.255f)+.08f*sinf(d*.44f-t)+.062f*warp;
  float extent=smooth(58,39,r+p*3)*smooth(6,14,d);
  float arm=0,lanes=0;
  for(int k=0;k<4;k++){
   float u=wrap(phase-k*1.570796f-.065f*k*sinf(t*3.f+k))*max(3.25f,.216f*r);
   float strength=(k%2==0?.74f:1.08f)*(.74f+.31f*sinf(t*2+k+1)+.16f*cosf(4*t+k));
   arm+=strength*(1.03f*g(u/1.26f)+.27f*g(u/2.97f));
   lanes+=strength*(g((u+1.28f)/.85f)+.37f*g((u+.6f)/2.2f));
  }
  float spur=wrap(twist(a,b,26.6f,.196f))*max(2.f,r*.2f);
  arm+=.69f*g(spur/1.05f)*g((t-.16f)/.68f);
  lanes+=.37f*g((spur+.54f)/.75f)*g((t-.16f)/.62f);
  // Shear a patchy, high-frequency noise cascade along the orbital direction.
  float angle=-.19f*logf(.1f+d);
  float u=a*cosf(angle)-b*sinf(angle),v=b*cosf(angle)+a*sinf(angle);
  float coarse=fb(.48f*u,.48f*v), w=fb(u*1.7f+.39f*q,v*1.7f+.4f*p,4);
  float fine=fb(u*3.3f,v*3.3f,3);
  float thin=fb(a*.92f+warp+.38f*w,b*.92f+.5f*q+.38f*fine,4);
  float floc=expf(.69f*coarse+.63f*w+.28f*fine-.3f*p);
  float fade=extent*expf(-max(0.f,r-16)*.041f);
  float young=(arm+.009f*g((d-21)/25))*fade*floc;
  float knots=smooth(.76f,1.99f,w+.66f*coarse+.52f*fine+.51f*thin);
  float hii=knots*arm*fade;
  float dust=(lanes+.32f*arm+.12f)*extent*expf(-max(0.f,d-21)*.05f)*expf(.6f*coarse+1.04f*thin+.48f*warp+.53f*fine);
  float old=expf(-r/15.6f)*(.38f+1.07f*arm)*expf(.24f*p+.17f*w+.18f*warp)*smooth(57.8f,36.f,r);
  data[j*N+i]={encode(young*.4f),encode(dust*.15f),encode(hii),encode(old)};
 }
 fwrite(data.data(),sizeof(Color),data.size(),stdout);
}
