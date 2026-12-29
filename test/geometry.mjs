import assert from 'node:assert/strict';
import {length,diff,SUN,projection} from '../public/engine.js';
import {journey,home,frame} from '../public/journey.js';
import {Navigation} from '../public/navigate.js';
const almost=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const a=journey(0,true), b=journey(24,true);
almost(length(diff(a.pos,b.pos)),0);
for(const key of ['yaw','pitch','roll','fov','build'])almost(a[key],b[key]);
almost(length(diff(home().pos,SUN)),0);
for(const w of [375,1024,1440]){
  for(let i=0;i<=1440;i++){
    const s=frame(journey(i/60,true),w/900);
    const p=projection(w,900,s).project([0,0,0]);
    assert(p.every(Number.isFinite)&&p[2]>0);
    assert(0<=s.build&&s.build<=1);
  }
}
const nav=new Navigation(false);
for(let i=0;i<630;i++)nav.tick(1/60);
almost(nav.radius,181);
nav.setZoom(1);
for(let i=0;i<90;i++)nav.tick(1/60);
almost(nav.radius,1.8);
nav.setZoom(0);
for(let i=0;i<90;i++)nav.tick(1/60);
almost(nav.radius,320);
nav.materialize();nav.tick(.4);const before=nav.pose.build;
nav.toggle();nav.tick(.4);almost(nav.pose.build,before);
nav.toggle();nav.tick(.4);assert(nav.pose.build>before);
for(let i=0;i<300;i++)nav.tick(1/60);
assert(!nav.moving);almost(nav.pose.build,1);
console.log('Camera path, zoom bounds and pause passed');
