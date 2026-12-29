import {orbit,rng,look,mix,clamp,length,diff,blend} from './engine.js';
import {step,shortest} from './journey.js';

const launchAngles=[.84,2.41,-1.08,-2.7,.84,-2.03,1.94,-.68,2.65];
const seed=rng(5318);
const trails=Array.from({length:1550},()=>{
 const theta=seed()*Math.PI*2;
 return [Math.sin(theta),Math.cos(theta),seed(),.48+seed(),.2+.8*seed()];
});

// Perspective streaks at the change of scale. The vanishing point follows the
// destination as the camera swings into line.
export function warp(ctx,w,h,phase,point){
 const light=step(phase,.14,.46)*(1-step(phase,.51,.82));
 if(light<=0)return;
 const half=Math.min(w,h);
 const cx=mix(point[0],w*.5,step(phase,.1,.36)),cy=mix(point[1],h*.5,step(phase,.1,.36));
 ctx.save();ctx.translate(cx,cy);ctx.globalCompositeOperation='lighter';
 const halo=ctx.createRadialGradient(0,0,0,0,0,half*.59);
 halo.addColorStop(0,'#e4fbff');halo.addColorStop(.029,'#7ddaff93');halo.addColorStop(.17,'#2f9fff37');halo.addColorStop(1,'#1e6dea00');
 ctx.globalAlpha=light*.84;ctx.fillStyle=halo;ctx.fillRect(-half,-half,2*half,2*half);
 const motion=step(phase,.12,.86)*1.24;
 for(const [x,y,offset,speed,size] of trails){
   const depth=(offset+motion*speed)%1;
   const r=half*.057/(1.045-depth);
   const stretch=.002+light*light*(.005+size*.74*depth**3);
   ctx.globalAlpha=light*size*step(depth,0,.36)*(1-step(depth,.93,1))*.85;
   ctx.strokeStyle=speed<.65?'#ffca9d':speed<1?'#7cbcff':'#d9f6ff';
   ctx.lineWidth=Math.max(.64,size*r*.0046);
   ctx.beginPath();ctx.moveTo(x*r,y*r);ctx.lineTo(x*r*(1+stretch),y*r*(1+stretch));ctx.stroke();
 }
 // A narrow bloom traces the transition from the galactic to the orbital view.
 const pulse=light**3;
 const streak=ctx.createLinearGradient(-half*.56,0,half*.56,0);
 streak.addColorStop(0,'#307ee900');streak.addColorStop(.44,'#72dcff6e');
 streak.addColorStop(.5,'#e4faff');streak.addColorStop(.56,'#72dcff6e');streak.addColorStop(1,'#307ee900');
 ctx.globalAlpha=pulse*.87;ctx.fillStyle=streak;ctx.fillRect(-half*.56,-.7,1.12*half,1.4);
 ctx.restore();
}
const strength=p=>clamp(.182+.21*Math.sqrt(p.radius??(p.kind==='gas'?8:1)),.28,.92);
const limitPitch=x=>clamp(x,-1.5,1.5);
export class Flight{
 constructor(system,origin,reduced){
   this.system=system;this.origin=origin;this.reduced=reduced;
   this.phase=reduced?1:0;this.paused=reduced;this.clock=0;this.index=-1;
   this.yaw=0;this.pitch=0;this.zoom=0;this.targetZoom=0;
   const n=system.planets.length;
   this.base=n===1?8:n===2?5.1:3.55;
   this.spacing=n>1?(n>4?2.04:3.35):1;
   this.outer=this.base+(n-1)*this.spacing;
   this.overviewDistance=(this.outer+1.35)*2.97;
   this.offsets=system.planets.map((p,i)=>launchAngles[i]??(2.4*i));
   this.from=null;
 }
 get active(){return !this.paused||!!this.from||Math.abs(this.zoom-this.targetZoom)>.0001}
 get planets(){return this.system.planets}
 get focused(){return this.index!==-1}
 select(index){
   if(index===this.index)return;
   if(this.pose&&!this.reduced)this.from={...this.pose,t:0};
   this.index=index;
   this.phase=1;this.yaw=0;this.pitch=0;this.zoom=this.targetZoom=0;
 }
 move(dx,dy){
   this.phase=1;
   this.yaw-=dx;this.pitch=clamp(this.pitch+dy,-2.44,1.38);
 }
 zoomBy(delta){this.setZoom(this.targetZoom+delta)}
 setZoom(value){
   this.phase=1;
   this.targetZoom=clamp(value,-.86,this.focused?.52:1.72);
   if(this.reduced)this.zoom=this.targetZoom;
 }
 tick(dt,aspect,height=900){
   if(!this.paused){
     this.phase=Math.min(1,this.phase+dt/4.15);
     this.clock+=dt*step(this.phase,.7,1);
   }
   this.zoom=mix(this.zoom,this.targetZoom,1-Math.exp(-dt*13));
   const phase=this.phase,sys=this.system,t=this.clock;
   const narrow=1-step(aspect,.49,1);
   const scale=this.outer/17.83;
   const items=this.planets.map((p,i)=>{
     const d=this.base+this.spacing*i;
     // Compressed orbital rates retain ordering, with cinematic starting phases.
     const a=this.offsets[i]+t*.072*Math.pow(this.planets[0].days/p.days,.22);
     const radius=strength(p)*(1+Math.min(1,1-scale)*.49)*(1+.20*narrow);
     return {...p,index:i,pos:[Math.sin(a)*d,0,Math.cos(a)*d],radius,
       tilt:p.kind==='rings'?.28:p.name==='Uranus'?1.42:.16,seed:i*4.86,
       spin:t*(p.kind==='gas'?.14:.068),a};
   });
   const planet=items[this.index];
   const jump=step(phase,.27,.84);
   const coast=step(phase,.64,1);
   let distance=this.overviewDistance*Math.exp((1-jump)*6.6)*(1-.063*narrow)*(1+.22*(1-step(height,340,560)));
   distance*=1-.33*step(phase,.53,.77)*(1-coast);
   let yaw=this.yaw-1.44*(1-coast)+.14*(1-step(phase,.67,.82));
   let pitch=.54+.43*narrow+this.pitch-.39*(1-coast);
   let roll=-.073-.32*(1-coast);
   let aim=[0,0,0];
   let weight=0;
   if(planet){
     weight=1;
     yaw=planet.a+Math.PI-.93+this.yaw;
     pitch=.29+this.pitch;
     roll=0;
     distance=planet.radius*(planet.kind==='rings'?10:6.75);
     distance*=mix(1,.64,narrow);
     aim=planet.pos;
   }
   distance*=Math.exp(-this.zoom);
   pitch=limitPitch(pitch);
   if(this.from){
     const a=this.from;
     a.t=Math.min(1,a.t+dt/1.68);
     const k=step(a.t,0,1);
     aim=blend(a.aim,aim,k);
     distance=Math.exp(mix(Math.log(a.distance),Math.log(distance),k));
     yaw=a.yaw+shortest(yaw-a.yaw)*k;
     roll=mix(a.roll,roll,k)-Math.sin(Math.PI*k)*.135;
     pitch=limitPitch(mix(a.pitch,pitch,k)+Math.sin(Math.PI*k)*.17);
     weight=mix(a.weight,weight,k);
     if(a.t===1)this.from=null;
   }
   this.pose={aim,distance,yaw,pitch,roll,weight};
   const view=orbit(distance,yaw,pitch,mix(1.72,1.59,weight),roll);
   view.pos=view.pos.map((a,i)=>a+aim[i]);
   // A binary is drawn at its common center. Faint companions of other hosts
   // are omitted at the scale of the displayed planets.
   const binary=sys.id==='kepler-16';
   const col=sys.id==='sun'?'#ffb452':sys.color;
   items.push({index:-1,pos:binary?[.46,0,.38]:[0,0,0],radius:binary?.92:1.24,kind:'star',color:col});
   if(binary)items.push({index:-2,pos:[-1.13,0,-.94],radius:.61,kind:'star',color:'#f87445'});
   // Avoid unrelated foreground objects crossing the lens on close approaches.
   if(weight>0)for(const item of items){
     if(item.index!==this.index)item.alpha=1-step(weight,.12,.84);
   }
   // Approach in galactic coordinates until the change from kly to local units.
   const start=this.origin;
   const toward=length(diff(start.pos,sys.pos))>.000001?look(start.pos,sys.pos):start;
   const steer=step(phase,0,.35),settle=step(phase,.45,.89);
   const progress=step(phase,.12,.65);
   const sky={
     pos:blend(start.pos,sys.pos,1-(1-progress)**3),
     yaw:start.yaw+shortest(toward.yaw-start.yaw)*steer+shortest(.19-toward.yaw)*settle+.31*yaw*settle,
     pitch:mix(mix(start.pitch,toward.pitch,steer),-.12+.17*pitch,settle),
     roll:mix(start.roll,.31,step(phase,0,.75))-.53*Math.sin(steer*Math.PI),
     fov:mix(start.fov,.56,steer)+.33*settle+.2*narrow*settle,
     gain:mix(start.gain??1,.74,progress),build:mix(start.build??1,1,steer)
   };
   this.sky=sky;
   return {view,sky,items,alpha:step(phase,.34,.56),mask:.84,fade:(1-.93*weight)*step(phase,.51,.8),
     base:this.base,spacing:this.spacing,count:this.planets.length,time:t};
 }
}
