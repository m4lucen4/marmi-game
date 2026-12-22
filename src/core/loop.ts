import * as THREE from 'three';
import { S, enemies, suns } from './state';
import { $ } from './util';
import { WATER_Y } from './constants';
import { DEEP, SKY, camera, renderer, scene } from '../render/renderer';
import { sunL } from '../render/lights';
import { landAt } from '../world/terrain';
import { WORLD_X, WORLD_Z_MIN } from '../world/layout';
import { movers } from './physics';
import { P, axo, axoFace } from '../entities/player';
import { updateAxoMotion } from '../entities/axo-motion';
import { updateFrogMotion } from '../entities/frog-motion';
import { B, animBurbu, bub } from '../entities/companion';
import { toast } from '../ui/toast';
import { timerHUD } from '../ui/hud';
import { PYR } from '../world/pyramid';
import { boat, ferry } from '../world/docks';
import { lilies } from '../world/scenery';
import { FOAM_N, W_CREST, W_DEEP, W_FOAM, W_MID, foamGeo, foamPos, placeFoam, shore, shoreMat, tideAt, tideHUD, tideStrength, waterGeo, waveH } from '../world/water';
import { sealife } from '../world/sealife';
import { updateEnemies } from '../entities/enemies';
import { updateCritters } from '../entities/critters';
import { updateFisher } from '../npcs/fisherman';
import { updateVillage } from '../npcs/village';
import { updateCrocs } from '../entities/crocs';
import { tubeArena, tubeWorld } from '../world/tubes';
import { LAIR } from '../world/lair';
import { CAVE, updateCave } from '../world/cave';
import { updateBoss } from '../entities/boss';
import { updateCamera } from '../render/camera';
import { updateWarp } from '../world/warp';
import { updateBubble, updateItems, updatePlayer } from '../entities/player-controller';

/* ---------- update ---------- */

function update(dt){
  S.time+=dt;
  for(const s of movers){
    const p=s.move.base.clone();p[s.move.axis]+=Math.sin(S.time*s.move.speed+s.move.phase)*s.move.amp;
    s.delta.subVectors(p,s.mesh.position);s.mesh.position.copy(p);s.min.add(s.delta);s.max.add(s.delta);
  }
  for(const t of[tubeWorld,tubeArena])if(t.rise>0&&t.rise<1){t.rise=Math.min(1,t.rise+dt*.8);t.g.scale.y=t.rise}
  if(S.warp){updateWarp(dt);updateCamera(dt)}
  else{
    if(P.onGround&&P.ground&&P.ground.delta)P.pos.add(P.ground.delta);
    updatePlayer(dt);
    if(!S.warp){updateBubble(dt);updateEnemies(dt);updateCrocs(dt);updateCritters(dt);updateCave(dt);updateVillage(dt);updateItems(dt);updateBoss(dt)}
    updateCamera(dt);
  }
  if(S.toastT>0){S.toastT-=dt;if(S.toastT<=0)$('toast').classList.remove('on')}
}
function ambient(dt){
  S.time+=dt;S.yaw+=dt*.08;
  for(const s of movers){const p=s.move.base.clone();p[s.move.axis]+=Math.sin(S.time*s.move.speed+s.move.phase)*s.move.amp;s.delta.subVectors(p,s.mesh.position);s.mesh.position.copy(p);s.min.add(s.delta);s.max.add(s.delta)}
  for(const s of suns)if(!s.taken&&!s.hidden)s.m.rotation.y+=dt*2;
  axo.g.position.copy(P.pos);axo.g.rotation.y=P.yaw;axoFace();
  updateAxoMotion(dt,true,false);   // no physics on the title screen: standing idle
  B.pos.set(P.pos.x,P.pos.y+2.05+Math.sin(S.time*3)*.08,P.pos.z);bub.position.copy(B.pos);animBurbu(dt);
  for(const e of enemies){
    e.mesh.position.copy(e.body.pos);
    // frogs idle too: standing still, no hop coming
    if(e.type==='frog'&&e.alive&&!e.captured)updateFrogMotion(e,dt,e.body,e.mesh.rotation.y,true,Infinity);
  }
  updateCamera(dt);
}
const _c=new THREE.Color();
function waves(dt){
  if(S.zone!=='world')return;
  // surface height + colour: deep teal in troughs, bright crests, white foam on the peaks
  const p=waterGeo.attributes.position,col=waterGeo.attributes.color;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i),h=waveH(x,z);p.setZ(i,h);
    const t=Math.min(1,Math.max(0,(h+.3)/.6));
    _c.copy(W_DEEP).lerp(W_MID,Math.min(1,t*1.6));if(t>.6)_c.lerp(W_CREST,(t-.6)/.4);if(h>.25)_c.lerp(W_FOAM,Math.min(1,(h-.25)/.08)*.8);
    col.setXYZ(i,_c.r,_c.g,_c.b);
  }
  p.needsUpdate=col.needsUpdate=true;waterGeo.computeVertexNormals();
  // foam flecks ride the tide
  for(let i=0;i<FOAM_N;i++){
    const x=foamPos[i*3],z=foamPos[i*3+2],c=tideAt(x,z);
    const nx=x+c.x*dt*1.1,nz=z+c.z*dt*1.1;
    if(Math.abs(nx)>WORLD_X+4||nz>88||nz<WORLD_Z_MIN||landAt(nx,nz)){placeFoam(i)}else{foamPos[i*3]=nx;foamPos[i*3+2]=nz}
    foamPos[i*3+1]=WATER_Y+waveH(foamPos[i*3],foamPos[i*3+2])+.04;
  }
  foamGeo.attributes.position.needsUpdate=true;
  // floating props bob and tilt on the swell
  for(const l of lilies){l.position.y=WATER_Y+waveH(l.position.x,l.position.z)+.03;l.rotation.x=Math.sin(S.time*1.7+l.position.x)*.08;l.rotation.z=Math.cos(S.time*1.3+l.position.z)*.08}
  shoreMat.opacity=.3+.2*Math.sin(S.time*2.2);
  for(const[i,s]of shore.entries()){s.position.y=WATER_Y+.04+Math.sin(S.time*1.6+i)*.06;const k=1+.012*Math.sin(S.time*1.3+i);s.scale.set(k,1,k)}
  for(const f of PYR.flames){const k=1+.18*Math.sin(S.time*13+f.ph)+.1*Math.sin(S.time*23+f.ph*2);f.fo.scale.set(1/k,k,1/k);f.fi.scale.set(1,.8+.4*Math.sin(S.time*17+f.ph),1);f.fo.rotation.y+=dt*3}
  PYR.light.intensity=.8+.25*Math.sin(S.time*11)+.1*Math.sin(S.time*29);
  boat.mesh.rotation.z=Math.sin(S.time*1.3)*.05;boat.mesh.rotation.x=Math.sin(S.time*1.1+1)*.03;
  ferry.mesh.rotation.x=Math.sin(S.time*1.2+2)*.05;ferry.mesh.rotation.z=Math.sin(S.time*1.05)*.03;
  updateFisher(dt);
  // tide HUD while swimming
  const s=tideStrength(),sign=Math.sign(s),el=$('tide');
  if(P.swim&&S.running){
    el.style.display='flex';
    const c=tideAt(P.pos.x,P.pos.z),rx=Math.cos(S.yaw),rz=-Math.sin(S.yaw),fx=-Math.sin(S.yaw),fz=-Math.cos(S.yaw);
    const ang=Math.atan2(c.x*rx+c.z*rz,c.x*fx+c.z*fz)*180/Math.PI;
    $('tideArrow').style.transform=`rotate(${ang}deg)`;
    const a=Math.abs(s);$('tideTxt').textContent=a<1.2?'Marea en calma':a<3?'Marea':'¡Marea fuerte!';
    if(sign!==tideHUD.last&&tideHUD.last!==0)toast('¡La marea cambió!',false,1.5);
  }else el.style.display='none';
  if(sign)tideHUD.last=sign;
}

export function loop(now: number){
  const dt=Math.min(.033,(now-S.last)/1000);S.last=now;
  if(S.running)update(dt);else ambient(dt);
  timerHUD();
  S.pressed={};
  waves(dt);
  sunL.position.set(P.pos.x+25,P.pos.y+45,P.pos.z+18);sunL.target.position.copy(P.pos);
  const lair=S.zone==='boss',cave=S.zone==='cave',under=S.zone==='world'&&camera.position.y<WATER_Y+waveH(camera.position.x,camera.position.z),bg=lair?LAIR:cave?CAVE.color:under?DEEP:SKY;
  if(S.zone==='world')sealife(dt,under);
  const fog=scene.fog as THREE.Fog;
  (scene.background as THREE.Color).copy(bg);fog.color.copy(bg);
  fog.near=under?1:cave?12:lair?25:70;fog.far=under?32:cave?60:lair?130:240;
  renderer.render(scene,camera);
  requestAnimationFrame(loop);
}
