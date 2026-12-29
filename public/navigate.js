import {clamp,mix,orbit,look,axes,length} from './engine.js';
import {home,core,wide,journey,formation,step,shortest,interpolate} from './journey.js';

const presets={galaxy:wide,inside:home,core};
const low=1.8, high=320;
const level=r=>clamp(Math.log(high/r)/Math.log(high/low),0,1);
const down=p=>clamp(p,-Math.PI/2+.001,Math.PI/2-.001);
export class Navigation{
  constructor(reduced){
    this.reduced=reduced;
    this.mode=reduced?'still':'intro';
    this.pose=reduced?wide():journey(0);
    this.time=0;this.forming=null;
    this.free=false;
    this.travel=null;
    this.zoom=null;
    this.keys=new Set();
  }
  get radius(){return length(this.pose.pos)}
  get amount(){return level(this.radius)}
  get moving(){return (this.mode!=='still'||this.forming!==null)&&!this.paused}
  get active(){return !!(this.moving||this.keys.size||this.zoom||this.travel)}
  get view(){
    if(this.travel)return this.travel.name;
    if(this.radius<18)return 'core';
    if(this.radius<55&&Math.abs(this.pose.pos[1])<5)return 'inside';
    return 'galaxy';
  }
  stop(){
    if(this.mode==='intro'&&this.time<4.7)this.forming=this.time;
    this.mode='still';this.paused=false;this.travel=null;this.zoom=null;
  }
  replay(){
    this.stop();this.free=false;
    this.mode='intro';this.time=0;this.forming=null;this.pose=journey(0);
  }
  visit(name,instant=false){
    this.stop();this.free=false;
    const to=presets[name]();
    this.forming=null;
    if(this.reduced||instant)this.pose=to;
    else this.travel={from:this.pose,to,t:0,name,duration:name==='core'?2.45:2.17};
  }
  materialize(){
    this.visit('inside',true);
    if(!this.reduced)this.forming=0;
  }
  toggle(){
    if(this.mode==='still'&&this.forming===null){
      this.stop();this.mode='spin';
    }else this.paused=!this.paused;
  }
  aim(dx,dy){
    this.stop();
    const s=this.pose;
    if(this.free||this.view!=='galaxy'){
      s.yaw+=dx;
      s.pitch=down(s.pitch-dy);
    }else{
      this.pose=orbit(this.radius,s.yaw-dx,down(s.pitch+dy),s.fov,s.roll);
    }
  }
  setZoom(amount){
    const last=this.zoom;
    this.stop();this.free=false;
    this.zoom=last||{start:this.pose,startRadius:this.radius,current:this.amount};
    this.zoom.end=clamp(amount,0,1);
  }
  zoomBy(n){this.setZoom((this.zoom?.end??this.amount)+n)}
  zoomTick(dt){
    const z=this.zoom;
    z.current=mix(z.current,z.end,this.reduced?1:1-Math.exp(-dt*14));
    if(Math.abs(z.end-z.current)<.0002){z.current=z.end;this.zoom=null}
    const r=high*Math.pow(low/high,z.current);
    const start=z.start, polar=look(start.pos);
    const above=step(r,26.6,108),wasAbove=step(z.startRadius,26.6,108);
    const climb=clamp((above-wasAbove)/Math.max(.001,1-wasAbove),0,1);
    const dive=clamp((wasAbove-above)/Math.max(.001,wasAbove),0,1);
    // As the observer reaches the disk the orbit flattens into the plane.
    const pitch=mix(mix(polar.pitch,.00075,dive),.64,climb);
    const lens=x=>.79+1.13*step(x,29,161)+.54*(1-step(x,1.8,19));
    const roll=mix(mix(start.roll,-.32,dive),-.145,climb);
    const s=orbit(r,polar.yaw,pitch,start.fov+lens(r)-lens(z.startRadius),roll);
    const align=1-step(Math.abs(Math.log(r/z.startRadius)),0,.87);
    s.pitch=down(s.pitch+align*(start.pitch-polar.pitch));
    s.yaw+=shortest(start.yaw-polar.yaw)*align;
    this.pose=s;
  }
  fly(dt){
    const held=k=>Number(this.keys.has(k));
    const dx=held('d')-held('a'),dy=held('e')-held('q'),dz=held('w')-held('s');
    const s=this.pose;
    const a=axes(s.yaw,s.pitch,s.roll);
    const rate=dt*(held('shift')?3.5:1)*(.035+.19*this.radius);
    const p=s.pos.map((v,i)=>v+(a[i]*dx+a[i+3]*dy+a[i+6]*dz)*rate);
    const r=length(p);
    s.pos=p.map(v=>v*clamp(r,.01,high)/Math.max(1e-9,r));
    this.free=true;
  }
  tick(dt){
    if(this.travel){
      const u=this.travel;
      u.t+=dt/u.duration;
      const t=step(u.t,0,1);
      this.pose=interpolate(u.from,u.to,t);
      if(u.t>=1){this.pose=u.to;this.travel=null}
    }else if(this.zoom)this.zoomTick(dt);
    else if(this.keys.size)this.fly(dt);
    else if(this.moving){
      if(this.mode==='intro'){
        this.time+=dt;
        this.pose=journey(Math.min(10.2,this.time));
        if(this.time>=10.2)this.mode='spin';
      }else if(this.mode==='spin'){
        const s=this.pose;
        if(this.view==='galaxy'&&!this.free)this.pose=orbit(this.radius,s.yaw+dt*.043,s.pitch,s.fov,s.roll);
        else s.yaw+=dt*.052;
      }
    }
    if(this.forming!==null&&!this.paused){
      this.forming+=dt;
      this.pose.build=formation(this.forming);
      if(this.forming>=4.7)this.forming=null;
    }
  }
}
