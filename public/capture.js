import {Galaxy,load} from './engine.js';
import {journey,frame} from './journey.js';

export async function setup(canvas){
  const scene=new Galaxy(canvas,await load());
  return t=>{
    const s=frame(journey(t*24,true),1);
    scene.render(s,{budget:canvas.width>1000?244:132});
  };
}
