import {Atlas} from './atlas.js';
import {Galaxy,load,projection,SUN,clamp,length,diff} from './engine.js';
import {Navigation} from './navigate.js';
import {frame,wide} from './journey.js';
import {available,start} from './motion.js';
import {$,notice,playIcon,installDialogs,landmarks,placeLabels} from './ui.js';

const canvas=$('space'),video=$('film');
const mobile=matchMedia('(pointer:coarse)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const cam=new Navigation(reduced.matches);
let scene,stars,raf=0,prev=0,steady=0,modal=false,movie=false;
let sensor=null,sensorID=0,dirty=true,labels=true;
let gps=null,playState=null,lastView='';
const pressed=new Map();
let tap=null,atlas=null;
const local=()=>atlas?.flight;
const nav=()=>local()||cam;
function arrive(system){
 takeControl();cam.stop();
 const sky=local()?.sky||frame(cam.pose,innerWidth/innerHeight);
 try{atlas.start(system,sky,reduced.matches)}
 catch(error){console.error(error);notice('Planet view unavailable. Try reloading.');return}
 refresh();
}
function depart(){
 if(local()){
   atlas.end();playState=null;gps=null;
   $('space').focus({preventScroll:true});
   refresh();
 }
}
let performanceLevel=mobile.matches?1:2,slow=0,fast=0;
const levels=[
  {pixels:142000,budget:52,points:.36},
  {pixels:325000,budget:77,points:.62},
  {pixels:700000,budget:96,points:1},
  {pixels:1350000,budget:128,points:1},
  {pixels:1950000,budget:172,points:1}
];
function resize(){
  const limit=mobile.matches?1580000:3400000;
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(limit/(innerWidth*innerHeight)));
  canvas.width=Math.max(1,Math.round(innerWidth*ratio));
  canvas.height=Math.max(1,Math.round(innerHeight*ratio));
  dirty=true;wake();
}
function wake(){
  if(!scene||movie||modal||document.hidden||raf)return;
  raf=requestAnimationFrame(draw);
}
function refresh(){
  dirty=true;
  wake();
}
function sync(s){
  const view=cam.view;
  if(view!==lastView){
    for(const key of ['galaxy','inside','core'])$(key).setAttribute('aria-pressed',key===view);
    lastView=view;
  }
  if(playState!==cam.moving){playIcon(cam.moving);playState=cam.moving}
  const r=cam.radius;
  const dist=(Math.round(r*(r<10?1000:10))*(r<10?1:100)).toLocaleString('en-US');
  if(gps!==dist){
    gps=dist;$('value').textContent=dist;
    $('distance').setAttribute('aria-valuetext',dist+' light-years from center');
  }
  $('distance').value=String(Math.round(cam.amount*1000));
  $('distance').parentElement.style.setProperty('--pos',100-cam.amount*100+'%');
  const visible=labels&&(s.build??1)>.99&&!cam.travel;
  $('skyLabels').hidden=!visible;
  if(visible)atlas.landmarks=placeLabels(projection(innerWidth,innerHeight,s).project,stars,innerWidth,innerHeight,length(diff(s.pos,SUN)),SUN);
}
function draw(now){
  raf=0;
  if(movie||modal||document.hidden){prev=0;return}
  const delta=prev?(now-prev)/1000:1/60;
  const dt=clamp(delta,.001,.1);
  if(prev&&(nav().active||pressed.size||sensor)){
    slow=delta>.037?slow+1:Math.max(0,slow-1);
    fast=delta<.020?fast+1:Math.max(0,fast-2);
    if(slow>6||fast>50){
      performanceLevel=clamp(performanceLevel+(slow>6?-1:1),0,mobile.matches?2:4);
      slow=fast=0;
    }
  }
  prev=now;
  const moving=nav().active||pressed.size;
  if(moving||dirty)steady=now;
  const refine=!moving&&!dirty&&now-steady>145;
  if(moving||refine||dirty){
    if(!local())cam.tick(dt);
    const s=frame(cam.pose,innerWidth/innerHeight);
    if(sensor)s.roll=0;
    if(!local())sync(s);
    const {pixels,budget,points}=levels[performanceLevel];
    const maxSamples=mobile.matches?172:265;
    const scale=Math.min(1,Math.sqrt((refine?(mobile.matches?1200000:3200000):pixels)/(canvas.width*canvas.height)));
    const quality={scale,budget:refine?maxSamples:budget,points:refine?1:points};
    if(local())atlas.render(dt,quality,labels);
    else {
      scene.render(s,quality);
      atlas.sky(s,!$('skyLabels').hidden);
    }
    dirty=false;
    document.body.classList.remove('loading');
  }
  if(!refine)wake();else prev=0;
}
function stopSensor(){
  sensorID++;
  if(sensor)sensor();
  sensor=null;
  $('motion').setAttribute('aria-pressed','false');
  $('motion').setAttribute('aria-label','Look around with phone');
}
function takeControl(){
  stopSensor();cam.keys.clear();
  $('hint').classList.add('hidden');refresh();
}
function visit(key){
  takeControl();depart();
  if(key==='inside'&&length(diff(cam.pose.pos,SUN))<.01&&cam.mode!=='intro')cam.materialize();
  else cam.visit(key);
}
function replay(){
  if(movie){video.currentTime=0;video.play().catch(()=>{});return}
  if(local()){arrive(local().system);return}
  takeControl();cam.replay();
}
function toggle(){
  if(movie){if(video.paused)video.play().catch(()=>{});else video.pause();return}
  takeControl();
  if(local())local().paused=!local().paused;else cam.toggle();
}
let resumeFilm=false;
function panelChange(open){
  modal=open;
  if(open){
    stopSensor();cam.keys.clear();prev=0;
    if(movie){resumeFilm=!video.paused;video.pause()}
  }else if(movie&&resumeFilm)video.play().catch(()=>{});
  else refresh();
}
installDialogs(panelChange);
$('play').onclick=toggle;
$('replay').onclick=replay;
$('inside').onclick=()=>visit('inside');
for(const key of ['galaxy','core'])$(key).onclick=()=>visit(key);
$('labels').onclick=()=>{
  labels=!labels;
  $('labels').setAttribute('aria-pressed',labels);
  $('labels').setAttribute('aria-label',labels?'Hide star labels':'Show star labels');
  refresh();
};
$('motion').hidden=!mobile.matches||!available();
$('sensorHelp').hidden=$('motion').hidden;
$('motion').onclick=async()=>{
  if(sensor){stopSensor();return}
  takeControl();
  const id=sensorID;
  let offset;
  try{
    const stop=await start((yaw,pitch)=>{
      if(id!==sensorID)return;
      if(!offset){
        cam.materialize();
        offset={yaw:cam.pose.yaw,pitch:cam.pose.pitch};
      }
      cam.pose.yaw=offset.yaw+yaw;cam.pose.pitch=clamp(offset.pitch+pitch,-1.569,1.569);refresh();
    });
    if(id!==sensorID){stop();return}
    sensor=stop;
    $('motion').setAttribute('aria-pressed','true');
    $('motion').setAttribute('aria-label','Stop phone motion');
    notice('Turn your phone to look around');
  }catch{if(id===sensorID)notice('Motion unavailable. Drag to look around.')}
};
function changeZoom(n){takeControl();nav().zoomBy(n*(local()?3.45:1))}
$('plus').onclick=()=>changeZoom(.080);
$('minus').onclick=()=>changeZoom(-.080);
$('distance').oninput=e=>{
  takeControl();
  const f=local(),p=e.target.value/1000;
  if(f)f.setZoom(-.86+p*(f.focused?1.38:2.58));else cam.setZoom(p);
};
const surface=document.querySelector('main');
surface.addEventListener('wheel',e=>{
  e.preventDefault();
  changeZoom(-clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?200:1)*(e.ctrlKey?.0028:.00043),-.15,.15));
},{passive:false});
surface.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(!pressed.size)tap={x:e.clientX,y:e.clientY,button:e.target.closest('button')};
  else {tap=null;takeControl();cam.stop()}
  canvas.setPointerCapture(e.pointerId);
  pressed.set(e.pointerId,[e.clientX,e.clientY]);
});
function span(){
  const [a,b]=pressed.values();
  return Math.max(15,Math.hypot(a[0]-b[0],a[1]-b[1]));
}
surface.addEventListener('pointermove',e=>{
  const last=pressed.get(e.pointerId);
  if(!last){
    if(atlas&&!pressed.size)canvas.style.cursor=atlas.hit(e.clientX,e.clientY)?'pointer':'';
    return;
  }
  if(tap){
    if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<4)return;
    tap=null;takeControl();cam.stop();
  }
  const before=pressed.size===2?span():0;
  pressed.set(e.pointerId,[e.clientX,e.clientY]);
  if(pressed.size===2)nav().zoomBy(Math.log(span()/before)*(local() ? .98 : .257));
  if(pressed.size===1){
    const outside=cam.view==='galaxy'&&!cam.free;
    const speed=(outside?3.9:2.63)/Math.max(380,Math.min(innerWidth,innerHeight));
    const dx=(e.clientX-last[0])*speed,dy=(e.clientY-last[1])*speed;
    if(local())local().move(dx,dy);else cam.aim(dx,dy);
  }
  refresh();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{
  if(!pressed.delete(e.pointerId))return;
  if(tap&&type==='pointerup'){
    if(tap.button){const button=tap.button;tap=null;button.click();refresh();return}
    const hit=atlas?.hit(tap.x,tap.y);
    if(hit)arrive(hit);else document.body.classList.toggle('clean');
  }
  tap=null;refresh();
});
// Pointer release activates markers above. Leave native keyboard clicks intact.
surface.addEventListener('click',e=>{
  if(e.detail&&e.target.closest('button'))e.stopPropagation();
},true);
canvas.addEventListener('dblclick',()=>{document.body.classList.remove('clean');if(local())return;visit(cam.view==='galaxy'?'inside':'galaxy')});
const shortcuts={1:'galaxy',2:'inside',3:'core'};
const arrows={arrowleft:[.09,0],arrowright:[-.09,0],arrowup:[0,.09],arrowdown:[0,-.09]};
window.addEventListener('keydown',e=>{
  if(modal||e.metaKey||e.altKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  if(k==='tab')document.body.classList.remove('clean');
  if(k==='escape'){
    if(document.body.classList.contains('clean'))document.body.classList.remove('clean');
    else if(local()?.focused)atlas.select(-1);else depart();
    return;
  }
  if(e.target=== $('distance')&&k.startsWith('arrow'))return;
  if(k===' '&&e.target.closest('button')&&e.target.matches(':focus-visible'))return;
  if(k===' '){e.preventDefault();if(!e.repeat)toggle()}
  else if(k==='r'){if(!e.repeat)replay()}
  else if(movie)return;
  else if(k==='h'){document.body.classList.toggle('clean')}
  else if(shortcuts[k])visit(shortcuts[k]);
  else if(k==='4'&&atlas)atlas.list(false);
  else if(local()&&arrows[k]){e.preventDefault();local().move(...arrows[k]);refresh()}
  else if(local()&&['w','a','s','d','q','e','shift'].includes(k))return;
  else if(arrows[k]){e.preventDefault();takeControl();cam.aim(...arrows[k])}
  else if(['w','a','s','d','q','e','shift'].includes(k)){
    if(e.repeat)return;
    stopSensor();cam.stop();cam.keys.add(k);refresh();
  }else if(k==='+'||k==='=')changeZoom(.055);
  else if(k==='-')changeZoom(-.055);
});
window.addEventListener('keyup',e=>cam.keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{cam.keys.clear();pressed.clear()});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
  prev=0;
  if(document.hidden){stopSensor();cam.keys.clear();pressed.clear()}else refresh();
});
function fallback(error){
  if(movie)return;
  console.warn('Using rendered film',error);
  depart();movie=true;stopSensor();
  document.body.className='movie';
  video.hidden=false;
  video.onplay=()=>playIcon(true);
  video.onpause=()=>playIcon(false);
  video.onerror=()=>{$('fallback').textContent='Film unavailable. Try reloading.'};
  video.src='milky-way-1080.mp4';
  playIcon(false);
  if(!reduced.matches&&!modal)video.play().catch(()=>{});
}
async function launch(){
  const data=await load();
  scene=new Galaxy(canvas,data);
  atlas=new Atlas(scene,arrive,depart,panelChange);atlas.refresh=refresh;
  stars=landmarks(data.stars,SUN);
  canvas.addEventListener('webglcontextlost',()=>fallback('WebGL context lost'));
  $('hint').textContent=mobile.matches?'Tap a cyan star  ·  Pinch to zoom':'Click a cyan star  ·  Drag to explore  ·  Scroll to zoom';
  setTimeout(()=>$('hint').classList.add('hidden'),reduced.matches?6000:14400);
  window.addEventListener('hashchange',()=>{
    if(movie)return;
    if(location.hash.startsWith('#system/'))atlas.openLink(location.hash);
    else if(!location.hash)depart();
  });
  if(location.hash.startsWith('#system/')){
    cam.stop();cam.pose=wide();cam.forming=null;
    atlas.openLink(location.hash);
  }
  resize();
}
launch().catch(fallback);
