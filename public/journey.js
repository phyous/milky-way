import {SUN,clamp,mix,ease,orbit,look} from './engine.js';

export const home=()=>look(SUN,[0,0,0],.79,-.39);
export const wide=()=>orbit(181,-.68,.66,1.92,-.145);
export const core=()=>orbit(12.7,.41,.13,.96,.14);
export const step=(x,a,b)=>ease(clamp((x-a)/(b-a),0,1));
export const shortest=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
export function interpolate(a,b,t){
  const r=mix(Math.hypot(...a.pos),Math.hypot(...b.pos),t);
  const aa=look(a.pos),bb=look(b.pos);
  const s=orbit(r,aa.yaw+shortest(bb.yaw-aa.yaw)*t,mix(aa.pitch,bb.pitch,t),mix(a.fov,b.fov,t),mix(a.roll,b.roll,t));
  s.yaw=a.yaw+shortest(b.yaw-a.yaw)*t;
  s.pitch=mix(a.pitch,b.pitch,t);
  s.build=mix(a.build??1,b.build??1,t);
  return s;
}

// The still camera is at the Sun while the light front crosses the disk.
// Ease the climb near the midplane so the local catalogue passes smoothly.
export function journey(seconds,film=false){
  const t=seconds;
  const rise=step(t,3.35,10.2), descend=step(t,15.4,22.9);
  const climb=rise*(1-descend);
  const s=interpolate(home(),wide(),Math.pow(climb,1.8));
  const pan=step(t,0,5.5)*(1-step(t,19,24));
  const twist=film?1.53*step(t,9.1,19.8):0;
  const drift=climb*twist;
  s.pos=orbit(Math.hypot(...s.pos),s.yaw+drift,s.pitch+.48*step(t,10.4,14.9)*(1-step(t,14.9,19.9))).pos;
  s.pitch=look(s.pos).pitch;
  s.yaw+=drift+(.22-.37*pan)*(1-climb);
  s.roll+=(-.145+.24*pan)*(1-climb)+.25*step(t,9.9,15.3)*(1-step(t,15.3,20.8));
  s.build=(.022+.978*(1-Math.pow(1-clamp(t/4.7,0,1),1.35)))*(1-step(t,22.1,24))+.022*step(t,22.1,24);
  return s;
}

// Use a wider field outside on tall screens, and more sky horizontally inside.
export function frame(s,aspect){
  const inside=1-step(Math.hypot(...s.pos),33,145);
  const portrait=1-step(aspect,.44,1.32);
  return {...s, fov:s.fov*(1+inside*.77*portrait),roll:s.roll-inside*.31*portrait};
}
