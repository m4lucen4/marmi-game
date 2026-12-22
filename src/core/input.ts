import { S } from './state';
import { $ } from './util';
import { camTouch, cvs, joy, locked } from './pointer';
import { startGame } from '../ui/overlays';

/* ---------- input ---------- */
const keys: Record<string, boolean>={};
export const down=(...c: string[])=>c.some(k=>keys[k]),hit=(...c: string[])=>c.some(k=>S.pressed[k]);
export const JUMP=['Space'],POUND=['ShiftLeft','ShiftRight','KeyC'],THROW=['KeyE','KeyF','Mouse'],LETGO=['KeyQ'];
addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.repeat)return;keys[e.code]=true;S.pressed[e.code]=true;
  if(e.code==='KeyH')$('help').classList.toggle('hide');
  if(e.code==='Enter'&&!S.running&&!$('start').classList.contains('hide'))startGame();
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});

cvs.addEventListener('pointerdown',e=>{
  if(!S.running)return;
  if(e.pointerType==='touch'){
    if(e.clientX<innerWidth/2&&joy.id===null){joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;const j=$('joy');j.style.display='block';j.style.left=(e.clientX-55)+'px';j.style.top=(e.clientY-55)+'px'}
    else if(camTouch.id===null){camTouch.id=e.pointerId;camTouch.x=e.clientX;camTouch.y=e.clientY}
    return;
  }
  if(locked()){keys.Mouse=true;S.pressed.Mouse=true}
  else{try{const p=cvs.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(err){}}
});
addEventListener('pointerup',e=>{
  if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;$('joy').style.display='none';$('knob').style.transform=''}
  if(e.pointerId===camTouch.id)camTouch.id=null;
  if(e.pointerType==='mouse')keys.Mouse=false;
});
addEventListener('pointercancel',e=>{if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;$('joy').style.display='none'}if(e.pointerId===camTouch.id)camTouch.id=null});
addEventListener('pointermove',e=>{
  if(e.pointerId===joy.id){let dx=(e.clientX-joy.ox)/45,dy=(e.clientY-joy.oy)/45;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}joy.x=dx;joy.y=-dy;$('knob').style.transform=`translate(${dx*35}px,${dy*35}px)`;return}
  if(e.pointerId===camTouch.id){S.yaw-=(e.clientX-camTouch.x)*.008;S.pitch+=(e.clientY-camTouch.y)*.006;camTouch.x=e.clientX;camTouch.y=e.clientY;return}
  if(e.pointerType==='mouse'&&S.running&&(locked()||(e.buttons&1))){S.yaw-=e.movementX*.0032;S.pitch+=e.movementY*.0028}
  S.pitch=Math.max(-.25,Math.min(1.25,S.pitch));
});
cvs.addEventListener('wheel',e=>{S.camDist=Math.max(5,Math.min(18,S.camDist+e.deltaY*.01));e.preventDefault()},{passive:false});
document.querySelectorAll<HTMLElement>('#touch .b').forEach(b=>{
  const k=b.dataset.k!;
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();keys[k]=true;S.pressed[k]=true});
  for(const ev of['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>{keys[k]=false});
});
