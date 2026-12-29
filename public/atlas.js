import {$,playIcon} from './ui.js';
import {systems} from './systems.js';
import {Flight,warp} from './flight.js';
import {projection,clamp,diff,length,SUN} from './engine.js';
import {unpack,Worlds} from './worlds.js';

const number=n=>n>=1000?Math.round(n).toLocaleString('en-US'):String(+n.toPrecision(3));
const count=n=>n+' planet'+(n===1?'':'s');
const period=days=>days>730?number(days/365.256)+' years':days<1?number(days*24)+' hours':number(days)+' days';
const dist=s=>s.distance?number(s.distance)+' ly from Sun':'Our home system';
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const formats=['#daaa7a','#9faeb4','#cf855f','#85cbca','#889ee7','#e9a688'];
function catalogEntry([name,x,y,z,distance,temp,records]){
 const color=!temp?'#ffe3b9':temp<3800?'#ff9267':temp<5000?'#ffc991':temp<6200?'#fff2bf':'#bedcff';
 const planets=records.map(([letter,days,au,radius],i)=>{
   const kind=radius>5?'gas':radius>1.9?'ice':days<2?'venus':'rock';
   const color=formats[(i+Math.round(days))%formats.length];
   return {name:name+' '+letter,days,au,radius,kind,color};
 });
 return {name,star:name,pos:[x,y,z],color,distance,planets,
   type:temp?Math.round(temp).toLocaleString('en-US')+' K star':'Planet host'};
}

const div=(el,name,text)=>{
 const node=document.createElement(name);node.textContent=text;el.append(node);return node;
};
const candidate=s=>({item:s,match:normalize([s.name,s.star,...s.planets.map(p=>p.name)].join(' '))});

export class Atlas{
 constructor(scene,go,leave,modal){
   this.scene=scene;this.go=go;this.exit=leave;this.modal=modal;
   this.all=systems.map(candidate);
   this.skyPoints=[];this.nodes=[];this.flight=null;
   this.ctx=$('effects').getContext('2d');
   this.dialog=$('directory');
   $('systems').onclick=$('otherSystems').onclick=()=>this.list(false);
   $('choose').onclick=()=>this.list(true);
   $('previous').onclick=()=>this.cycle(-1);
   $('next').onclick=()=>this.cycle(1);
   $('orbitView').onclick=()=>this.select(-1);
   $('sun').onclick=()=>go(systems[0]);
   $('leave').onclick=()=>leave();
   $('find').oninput=()=>this.results();
   this.dialog.querySelector('.close').onclick=()=>this.dialog.close();
   this.dialog.addEventListener('close',()=>this.modal(false));
   this.dialog.onclick=e=>{
     const b=this.dialog.getBoundingClientRect();
     if(e.target===this.dialog&&(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom))this.dialog.close();
   };
   $('results').onscroll=()=>{
     const e=$('results');
     if(e.scrollTop+e.clientHeight>e.scrollHeight-80)this.more();
   };
   this.ready=this.load();
 }
 async load(){
   try{
     const hosts=JSON.parse(new TextDecoder().decode(await unpack('hosts.gz')));
     this.all.push(...hosts.map(h=>candidate(catalogEntry(h))));
     if(this.dialog.open)this.results();
   }catch(e){console.warn('Using featured systems only',e)}
   try{
     this.land=await unpack('land.gz',1024*512);
     this.worlds?.setMap(this.land);
   }catch(e){console.warn('Earth map unavailable',e)}
 }
 async openLink(hash){
   const [,name,target]=hash.split('/');
   const matches=()=>this.all.find(({item})=>normalize(item.id||item.name)===normalize(name));
   if(!matches())await this.ready;
   const system=matches()?.item;
   if(!system)return;
   this.go(system);
   if(!this.flight)return;
   const i=system.planets.findIndex(p=>normalize(p.name)===target);
   if(i!==-1){
     if(this.flight.reduced)this.select(i);else this.flight.after=i;
   }
 }
 list(planets){
   this.listing=planets;
   $('directoryName').textContent=planets?this.flight.system.name:'Star systems';
   $('find').value='';$('find').hidden=planets;
   this.results();this.modal(true);
   this.dialog.querySelector('.close').autofocus=matchMedia('(pointer:coarse)').matches;
   this.dialog.showModal();
   if(!planets&&matchMedia('(pointer:fine)').matches)$('find').focus();
 }
 results(){
   const query=normalize($('find').value);
   this.rows=this.listing?this.flight.planets.map((p,i)=>({item:p,index:i})):
     this.all.filter(s=>s.match.includes(query));
   $('entryCount').textContent=this.listing?count(this.rows.length):
     this.rows.length.toLocaleString('en-US')+' star systems';
   this.rendered=0;$('results').replaceChildren();$('results').scrollTop=0;
   if(!this.rows.length)div($('results'),'p','No match in this catalogue. Try another star or planet.');
   this.more();
 }
 more(){
   const stop=Math.min(this.rows.length,this.rendered+40);
   while(this.rendered<stop){
     const {item,index}=this.rows[this.rendered++];
     const button=document.createElement('button');
     const icon=div(button,'i','');
     icon.style.setProperty('--tint',item.color);
     const title=div(button,'span',item.name);
     if(this.listing){
       icon.className='globe';div(title,'small','Orbit · '+period(item.days));
     }else div(title,'small',count(item.planets.length)+'  ·  '+dist(item));
     button.onclick=()=>{
       this.dialog.close();
       if(index!==undefined)this.select(index);
       else this.go(item);
     };
     $('results').append(button);
   }
 }
 start(system,origin,reduced){
   if(!this.worlds){
     this.worlds=new Worlds(this.scene);
     if(this.land)this.worlds.setMap(this.land);
   }
   this.flight=new Flight(system,origin,reduced);this.playing=null;
   this.clear();this.skyPoints=[];
   $('destination').textContent=system.name;
   document.body.classList.add('inSystem');
   $('skyLabels').hidden=true;
   $('planetNav').hidden=$('otherSystems').hidden=false;
   this.readout();
 }
 end(){
   this.flight=null;
   if(location.hash.startsWith('#system/'))history.replaceState(null,'',location.pathname+location.search);
   this.clear();this.skyPoints=[];
   $('visit').hidden=$('approach').hidden=$('planetNav').hidden=$('otherSystems').hidden=true;
   document.body.classList.remove('inSystem','trip');
 }
 cycle(by){
   const f=this.flight,n=f.planets.length;
   this.select(f.index<0?(by>0?0:n-1):(f.index+by+n)%n);
 }
 select(i){
   delete this.flight.after;this.flight.select(i);
   this.readout();
   this.clear();
   this.refresh();
 }
 readout(){
   const f=this.flight,s=f.system,p=f.planets[f.index];
   const url='#system/'+(s.id||normalize(s.name))+(p?'/'+normalize(p.name):'');
   if(location.hash!==url)history.replaceState(null,'',url);
   $('category').textContent=p?s.name+'  /  '+(f.index+1)+' of '+f.planets.length:s.type;
   $('objectName').textContent=p?p.name:s.name;
   $('facts').textContent=p?'Orbit · '+period(p.days)+(p.au?'   /   '+number(p.au)+' AU':''):count(s.planets.length)+'  ·  '+dist(s);
   $('annotation').textContent=p?p.note||(p.radius?'Estimated radius · '+number(p.radius)+' × Earth':'Radius unknown'):'Tap a planet for a close-up';
   $('orbitView').setAttribute('aria-pressed',!p);
 }
 clear(){
   for(const node of this.nodes)node.hidden=true;
   this.ctx.clearRect(0,0,innerWidth,innerHeight);
 }
 canvas(){
   const ctx=this.ctx,r=Math.min(2,devicePixelRatio||1);
   const w=Math.round(innerWidth*r),h=Math.round(innerHeight*r);
   if(ctx.canvas.width!==w||ctx.canvas.height!==h){
     ctx.canvas.width=w;ctx.canvas.height=h;ctx.setTransform(r,0,0,r,0,0);
   }else ctx.clearRect(0,0,innerWidth,innerHeight);
   this.visible=0;this.skyPoints=[];
   return ctx;
 }
 button(key,data,text){
   let node=this.nodes[this.visible];
   if(!node){
     node=document.createElement('button');div(node,'i','');div(node,'span','');
     node.onclick=()=>node.classList.contains('planet')?this.select(node.data):this.go(node.data);
     this.nodes.push(node);$('markers').append(node);
   }
   this.visible++;
   node.hidden=false;node.data=data;
   if(node.className!==key){
     node.className=key;node.firstChild.removeAttribute('style');
   }
   if(node.lastChild.textContent!==text)node.lastChild.textContent=text;
   return node;
 }
 finish(){
   for(let i=this.visible;i<this.nodes.length;i++)this.nodes[i].hidden=true;
 }
 hit(x,y){
   if(document.body.classList.contains('clean'))return null;
   let best=null,dist=matchMedia('(pointer:coarse)').matches?16:10;
   for(const s of this.skyPoints){
     const d=Math.hypot(x-s.x,y-s.y);
     if(d<dist){best=s.item;dist=d}
   }
   return best;
 }
 sky(s,show){
   const ctx=this.canvas();
   if(!show){this.finish();return}
   const width=innerWidth,height=innerHeight;
   const {project}=projection(width,height,s);
   const local=length(diff(s.pos,SUN))<3;
   const narrow=width<=780;
   const slots=[...(this.landmarks||[])],occupied=new Set();
   const sun=project(SUN);
   if(sun[2]>0)slots.push(sun);
   // Draw only the nearest representative of each cell. At galaxy scale,
   // thousands of local stars otherwise collapse into a handful of pixels.
   const size=local?(narrow?67:89):29;
   const max=narrow?2:3;
   const limit=local?this.all.length:systems.length;
   for(let i=1;i<limit;i++){
     const item=this.all[i].item;
     const [x,y,z]=project(item.pos);
     if(z<=0||x<14||x>width-16||y<80||y>height-(narrow?169:100))continue;
     if(x>width-70&&Math.abs(y-height/2)<160)continue;
     if(!local&&item.distance<5000)continue;
     const cell=Math.floor(x/size)+Math.floor(y/size)*2048;
     if(occupied.has(cell))continue;
     occupied.add(cell);
     if(slots.some(([a,b])=>Math.abs(a-x)<102&&Math.abs(b-y)<30))continue;
     if(this.skyPoints.some(p=>Math.abs(p.x-x)<size*.60&&Math.abs(p.y-y)<size*.60))continue;
     this.skyPoints.push({item,x,y});
     ctx.beginPath();ctx.arc(x,y,1.7,0,Math.PI*2);
     ctx.fillStyle='#c9faff';ctx.fill();ctx.lineWidth=1.1;ctx.strokeStyle='#143248ba';ctx.stroke();
     ctx.beginPath();ctx.arc(x,y,4.4,0,Math.PI*2);ctx.strokeStyle='#83e6ff72';ctx.stroke();
     if(this.visible>=max||x>width-(narrow?136:164)||y>height-(narrow?215:139))continue;
     if(i>systems.length&&Math.hypot(x-width*.5,y-height*.5)<90)continue;
     if(slots.some(([a,b])=>Math.abs(a-x)<163&&Math.abs(b-y)<60))continue;
     const el=this.button('host',item,item.name);
     el.style.transform='translate3d('+(x-6.5)+'px,'+(y-22)+'px,0)';
     el.setAttribute('aria-label','Fly to '+item.name);
     slots.push([x,y]);
   }
   this.finish();
 }
 render(dt,quality,labels){
   const f=this.flight,width=innerWidth,height=innerHeight;
   const ctx=this.canvas(),shot=f.tick(dt,width/height,height);
   if(f.phase===1&&f.after!==undefined){
     const dest=f.after;delete f.after;this.select(dest);
   }
   const trip=f.phase<.91;
   document.body.classList.toggle('trip',trip);
   $('visit').hidden=trip;
   $('approach').hidden=!trip;
   $('approach').style.opacity=String(Math.max(0,Math.min(1,f.phase*6,(.91-f.phase)*10)));
   if(this.playing!==!f.paused){playIcon(!f.paused);this.playing=!f.paused}
   const upper=f.focused?.52:1.72;
   const percent=(f.zoom+.86)/(upper+.86);
   $('distance').value=String(Math.round(percent*1000));
   $('distance').parentElement.style.setProperty('--pos',100-percent*100+'%');
   $('distance').setAttribute('aria-valuetext',number(Math.exp(f.zoom))+' times zoom');
   this.scene.render(shot.sky,quality);
   if(shot.alpha>0)this.worlds.render(shot);
   if(trip){
     const target=projection(width,height,shot.sky).project(f.system.pos);
     warp(ctx,width,height,f.phase,target[2]>.00001&&Math.abs(target[0])<width*2&&Math.abs(target[1])<height*2?target:[width*.5,height*.5]);
   }else if(!f.focused&&!f.from){
     const {project,focal}=projection(width,height,shot.view);
     const used=[];
     const sun=project([0,0,0]);
     const small=width<750;
     for(const item of shot.items){
       if(item.index<0)continue;
       const [x,y,z]=project(item.pos);
       if(z<=0||x<12||y<63||x>width-14||y>height-(width<=780&&height>520?154:65))continue;
       if(x>width-64&&Math.abs(y-height*.5)<156)continue;
       const span=clamp(item.radius*focal/z+6,10,58);
       const above=y<sun[1];
       const labelY=y+(above?-1:1)*(span+15);
       const hidden=!labels||used.some(([a,b])=>Math.abs(a-x)<(f.system.id==='sun'?(small?52:62):23)&&Math.abs(b-labelY)<19)||
         Math.hypot(x-sun[0],labelY-sun[1])<Math.min(60,focal*1.5/sun[2]);
       const short=f.system.id==='sun'?item.name:item.name.split(' ').at(-1);
       const button=this.button(hidden?'planet onlyDisc':'planet',item.index,short);
       button.setAttribute('aria-label','Explore '+item.name);
       button.firstChild.style.width=button.firstChild.style.height=span*2+'px';
       button.lastChild.style.top=above?'auto':'calc(50% + '+(span+4)+'px)';
       button.lastChild.style.bottom=above?'calc(50% + '+(span+4)+'px)':'auto';
       button.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
       if(!hidden)used.push([x,labelY]);
     }
   }
   this.finish();
 }
}
