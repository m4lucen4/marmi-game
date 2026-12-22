import * as THREE from 'three';
import { late } from '../core/late';
import { S, enemies, parts, suns } from '../core/state';
import { V } from '../core/util';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { sfx } from '../audio/sfx';
import { P, SPAWN, axo } from './player';
import { B, bub } from './companion';
import { hint, toast } from '../ui/toast';
import { scale } from '../world/collectibles';
import { hud } from '../ui/hud';
import type { Captive } from '../core/types';

/* ---------- gameplay helpers ---------- */
export function burst(p,color,n=8,speed=6){
  for(let i=0;i<n;i++){
    const m=mesh(new THREE.BoxGeometry(.22,.22,.22),M(color),p.x,p.y,p.z,false);scene.add(m);
    parts.push({m,v:new V((Math.random()-.5)*speed,Math.random()*speed+2,(Math.random()-.5)*speed),life:.9});
  }
}
export function breakCrate(s,silent=false){
  if(s.dead)return;s.dead=true;scene.remove(s.mesh);
  const c=s.mesh.position;
  if(!silent){burst(c,s.crate==='wood'?0xc98a47:0x8d8a86,10);sfx(140,.18,'sawtooth',.06,.4)}
  if(s.content==='scales'){for(let i=0;i<3;i++)scale(c.x+Math.cos(i*2.1)*.8,s.min.y+.7,c.z+Math.sin(i*2.1)*.8)}
  else{const su=suns.find(x=>x.id===s.content);if(su&&!su.taken){su.hidden=false;su.m.visible=su.beam.visible=true;if(!silent)toast('¡Había un sol de jade escondido dentro!')}}
}
// dmg is in hearts: beetles bite for half a heart, bigger dangers take a whole one
export function hurt(from,dmg=1){
  if(P.invuln>0||S.gameOver)return;
  if(P.capture)release();
  P.hp=Math.max(0,P.hp-dmg);P.invuln=1.6;
  const a=new V(P.pos.x-from.x,0,P.pos.z-from.z).normalize();
  P.vel.set(a.x*9,8,a.z*9);P.pound=null;sfx(200,.25,'sawtooth',.07,.4);
  if(P.hp<=0)gameOver();
  hud();
}
// Losing every heart wipes the run: suns and scales are lost and the game starts over from the title screen.
// There is no save, so a reload is the one reset that is sure to restore every system (crates, boss, village, tubes).
const GAME_OVER_DELAY_MS=3000;
function gameOver(){
  S.gameOver=true;S.running=false;P.vel.set(0,0,0);
  toast('¡Axo se quedó sin corazones! Pierde sus soles y escamas, y vuelve a empezar.',false,GAME_OVER_DELAY_MS/1000);
  if(document.pointerLockElement)document.exitPointerLock();
  setTimeout(()=>location.reload(),GAME_OVER_DELAY_MS);
}
const CAPTURE_TOAST: Record<Captive['type'],string>={
  frog:'¡Eres una rana! Espacio = megasalto · Q = soltar',
  beetle:'¡Eres un escarabajo! Embiste las cajas para romperlas · Q = soltar',
  wasp:'¡Eres una avispa! Mantén Espacio para volar · Q = soltar',
  porc:'¡Eres un puercoespín! Rueda contra las criaturas para derrotarlas · Q = soltar',
  croc:'¡Eres un cocodrilo! Nada rápido · E = morder · Q = soltar',
};
export function capture(e: Captive){
  P.capture=e;e.captured=true;e.crown.visible=true;axo.g.visible=false;P.energy=1;P.lunge=0;P.biteCd=0;
  P.pos.copy(e.body.pos);P.vel.set(0,0,0);P.r=e.body.r;P.h=e.body.h;P.pound=null;P.chain=0;
  B.state='captured';bub.visible=false;
  sfx(330,.1,'triangle',.08,2);sfx(660,.2,'triangle',.06,1.5,.08);
  toast(CAPTURE_TOAST[e.type],false,4);
}
export function release(){
  const e=P.capture;if(!e)return;
  P.capture=null;e.captured=false;e.crown.visible=false;e.stun=2.5;
  e.body.pos.copy(P.pos);e.body.vel.set(0,0,0);e.onRelease?.();P.lunge=0;
  axo.g.visible=true;P.r=.5;P.h=1.1;
  if(e.type==='croc'){
    // slide off the croc's side instead of hopping up: a hop lands on its back, and landing on a
    // croc's back bounces Axo up again, which would loop forever over the stunned croc
    const side=new V(Math.cos(P.yaw),0,-Math.sin(P.yaw));
    P.pos.addScaledVector(side,2.2);P.vel.set(side.x*2,0,side.z*2);
  }else{
    P.pos.y+=.1;P.vel.y=10;
    const f=new V(Math.sin(P.yaw),0,Math.cos(P.yaw));P.vel.x=-f.x*4;P.vel.z=-f.z*4;
  }
  B.state='idle';bub.visible=true;B.pos.copy(P.pos).add(new V(0,2,0));
  sfx(500,.15,'triangle',.06,.5);
}
export function kill(e){e.alive=false;e.respawn=12;e.mesh.scale.y=.25;e.hideT=.5;burst(e.body.pos.clone().add(new V(0,.4,0)),0x4a2f9a,6,4);sfx(260,.15,'square',.06,.3);P.scales++;hud()}
export function poundImpact(){
  sfx(90,.25,'sawtooth',.09,.5);S.shake=.35;burst(P.pos.clone(),0xd4c49a,8,5);
  if(P.ground&&P.ground.crate==='wood')breakCrate(P.ground);
  else if(P.ground&&P.ground.crate==='stone')hint('stone','¡Demasiado dura! Algo con un caparazón resistente podría romperla.');
  for(const e of enemies)if(e.alive&&!e.captured&&e.type==='beetle'&&Math.hypot(e.body.pos.x-P.pos.x,e.body.pos.z-P.pos.z)<2.8&&Math.abs(e.body.pos.y-P.pos.y)<1.5)kill(e);
}
