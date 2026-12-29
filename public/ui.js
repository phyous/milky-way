export const $=id=>document.getElementById(id);
let noticeTimer;
export function notice(text){
  $('notice').textContent=text;
  $('notice').classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').classList.remove('visible'),3100);
}
const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
export function playIcon(playing){
  $('play').setAttribute('aria-label',playing?'Pause motion':'Resume motion');
  $('play').querySelector('path').setAttribute('d',playing?'M7 5.5h3v13H7zm7 0h3v13h-3z':'M7 4.5 19 12 7 19.5Z');
}
export function installDialogs(onChange){
  for(const b of document.querySelectorAll('.tools button,#zoom button'))b.dataset.tip='';
  for(const a of document.querySelectorAll('.file'))a.append(document.querySelector('[data-open=downloads] svg').cloneNode(true));
  for(const button of document.querySelectorAll('[data-open]')){
    const panel=$(button.dataset.open);
    const closer=document.createElement('button');
    closer.className='close';
    closer.setAttribute('aria-label','Close');
    closer.innerHTML=svg('M6 6l12 12M6 18 18 6');
    panel.prepend(closer);
    button.onclick=()=>{
      onChange(true);
      panel.showModal();
      panel.scrollTop=0;
    };
    closer.onclick=()=>panel.close();
    panel.addEventListener('click',e=>{
      const rect=panel.getBoundingClientRect();
      if(e.target===panel&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))panel.close();
    });
    panel.addEventListener('close',()=>onChange(false));
  }
  function brief(){
    const place=$('target').value.trim()||'the Milky Way';
    $('brief').value=`Build a self-contained interactive 3D journey through ${place}. First check reliable astronomy sources for scale, structure, orientation, color and available 3D positions. Cite them in a short guide and identify which parts you reconstruct.

Begin inside the scene. Let points of light materialize in a wave spreading outward from the viewer, settle into depth, then reveal the surrounding structure as if a hologram is forming around them. Let the viewer interrupt, stay inside, turn all the way around, or pull back to see the entire object.

Where there are known planetary systems, make their stars selectable. Let the camera accelerate toward a chosen star and settle into an orbital view, with clickable planet close-ups and a way back to the sky. Distinguish catalogue values from artistic interpretations.

Use WebGL with true camera translation, occlusion, parallax, and layered volumetric light and dust where appropriate. Design a distinctive, quiet full-screen interface. Provide one-touch viewpoints, drag, pinch, wheel, keyboard flight, replay, pause, optional motion controls and reduced motion support. Adapt quality on slower hardware and test portrait and landscape layouts.

Bundle all runtime files locally with credits. Include a seamless 24-second square film in 2160px and 1080px sizes, a fallback for devices without WebGL, and a small animated GIF in the README. Make the site ready for GitHub Pages.`;
    $('copy').textContent='Copy brief';
  }
  brief();
  $('target').oninput=brief;
  $('copy').onclick=async()=>{
    const area=$('brief');
    try{
      await navigator.clipboard.writeText(area.value);
      $('copy').textContent='Copied';
    }catch{
      area.focus();area.select();area.setSelectionRange(0,area.value.length);
      $('copy').textContent=document.execCommand('copy')?'Copied':'Select and copy the text above';
    }
  };
  const root=document.documentElement;
  const fullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const expand=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  if(!expand||!exit||document.fullscreenEnabled===false)$('full').hidden=true;
  else {
    const sync=()=>{
      $('full').setAttribute('aria-label',fullscreen()?'Exit full screen':'Full screen');
      $('full').innerHTML=svg(fullscreen()?'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4':'M3.5 9V4h5m7 0h5v5m0 6v5h-5m-7 0h-5v-5');
    };
    $('full').onclick=async()=>{
      try{if(fullscreen())await exit.call(document);else await expand.call(root)}
      catch{notice('Full screen is unavailable in this browser.')}
    };
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('webkitfullscreenchange',sync);
  }
}

const selected=[['Sirius',0],['Alpha Centauri',3],['Vega',4],['Rigel',6],['Betelgeuse',9],['Aldebaran',13],['Antares',15],['Deneb',19],['Polaris',46]];
export function landmarks(data,sun){
  return selected.map(([name,index])=>{
    const i=index*5;
    const star=document.createElement('div');
    star.className='landmark';
    star.innerHTML='<i></i><span>'+name+'</span>';
    $('skyLabels').append(star);
    return {star,pos:[-data[i],sun[1]+data[i+1],sun[2]+data[i+2]]};
  });
}
export function placeLabels(project,stars,width,height,nearby,sun){
  const mobile=width<=780&&height>520;
  const used=[];
  function place(el,position,show){
    if(show){
      const [x,y,z]=project(position);
      const atSun=el.id==='sun';
      const rail=Math.abs(y-height/2)<155;
      const rightLimit=width-(rail?68:18);
      const flip=x>rightLimit-(atSun?(width<=780?55:78):95);
      el.classList.toggle('flip',flip);
      show=z>0&&x>24&&x<rightLimit&&y>(height<450?64:84)&&y<height-(mobile?190:height<450?72:116)&&
        !used.some(([a,b])=>Math.abs(x-a)<116&&Math.abs(y-b)<38);
      if(show){
        el.style.transform='translate3d('+(x-8.5)+'px,'+(y-22)+'px,0)'+(flip?' translateX(calc(17px - 100%))':'');
        used.push([x,y]);
      }
    }
    el.hidden=!show;
  }
  place($('sun'),sun,nearby>.16);
  for(const {star,pos} of stars)place(star,pos,nearby<1.5);
  return used;
}
