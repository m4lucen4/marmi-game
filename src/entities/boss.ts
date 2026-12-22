import * as THREE from 'three';
import { runSeconds } from '../ui/hud';
import { S, enemies } from '../core/state';
import { $, V, lerpAng } from '../core/util';
import { G } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { jingle, sfx } from '../audio/sfx';
import { locked } from '../core/pointer';
import { moveBody } from '../core/physics';
import { makeBeetle, makeSun } from './characters';
import { P } from './player';
import { hint, toast } from '../ui/toast';
import { burst, hurt, release } from './actions';
import { enemy } from './enemies';
import { showTube, tubeArena } from '../world/tubes';
import { obsidianMat } from '../world/lair';
import { late } from '../core/late';
import type { Body } from '../core/types';

// the boss
export const bossM=makeBeetle();
(bossM.children[0] as THREE.Mesh).material=obsidianMat(8,2,{roughness:.22,metalness:.45});   // the King's shell is obsidian too
for(let i=0;i<5;i++){const a=i/5*Math.PI*2;bossM.add(mesh(new THREE.ConeGeometry(.07,.3,5),M(0xffc83d,{emissive:0x6a4500}),Math.cos(a)*.2,.8,.85+Math.sin(a)*.2,false))}
const weak=mesh(new THREE.SphereGeometry(.24,12,8),new THREE.MeshStandardMaterial({color:0xff7a3d,emissive:0xff4a00,emissiveIntensity:.3}),0,.85,-.3,false);bossM.add(weak);
bossM.scale.setScalar(3.1);bossM.visible=false;scene.add(bossM);
// membranous wings, folded away until the wing attack
const bossWings: THREE.Group[]=[];
for(const s of[-1,1]){
  const p=new THREE.Group();p.position.set(s*.25,.82,.05);bossM.add(p);
  const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(s*.9,.55,s*1.75,.2);sh.quadraticCurveTo(s*1.55,-.35,s*1.2,-.55);sh.quadraticCurveTo(s*.6,-.5,0,-.2);
  const w=mesh(new THREE.ShapeGeometry(sh),new THREE.MeshStandardMaterial({color:0xffb347,transparent:true,opacity:.6,side:THREE.DoubleSide,emissive:0x7a3000,emissiveIntensity:.45,depthWrite:false}),0,0,0,false);
  w.rotation.x=-Math.PI/2;p.add(w);
  for(const k of[.4,.8,1.2]){const v=mesh(new THREE.BoxGeometry(k*.9,.012,.025),M(0x5a2a10),s*k*.45,.005,-k*.12,false);v.rotation.y=s*-.25;p.add(v)}
  p.scale.setScalar(.05);bossWings.push(p);
}
// fire tornado: three additive funnels plus a spiral of flames, following the boss
const tornado=new THREE.Group();tornado.visible=false;scene.add(tornado);
const tMats=[0xff4a1f,0xff9a1f,0xffe14a].map((c,i)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.42-i*.08,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
const tCones=[0,1,2].map(i=>{const c=mesh(new THREE.CylinderGeometry(3.3-i*.75,1.3-i*.3,6.2-i,20,1,true),tMats[i],0,3.1-i*.3,0,false);tornado.add(c);return c});
const tFlames: {fl:THREE.Mesh;a:number;y:number}[]=[];for(let i=0;i<16;i++){const fl=mesh(new THREE.ConeGeometry(.3,1,6),tMats[1+(i%2)],0,0,0,false);tornado.add(fl);tFlames.push({fl,a:i/16*Math.PI*2,y:i/16*5.6})}
// beetles flung by the wing attack: they fly in an arc, then land and fight
const bossShots: {m:THREE.Group;from:THREE.Vector3;to:THREE.Vector3;t:number;dur:number}[]=[];
function launchMinion(){
  const from=boss.body.pos.clone().add(new V(0,3.4,0)),ang=Math.random()*Math.PI*2,d=2.5+Math.random()*3;
  const to=new V(Math.max(-14,Math.min(14,P.pos.x+Math.cos(ang)*d)),0,Math.max(-274,Math.min(-246,P.pos.z+Math.sin(ang)*d)));
  const m=makeBeetle();m.position.copy(from);scene.add(m);bossShots.push({m,from,to,t:0,dur:1.1});sfx(320,.25,'square',.05,1.8);
}
function clearBossMinions(){
  for(const s of bossShots)scene.remove(s.m);bossShots.length=0;
  for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];if(!e.temp)continue;if(e.captured)release();scene.remove(e.mesh);enemies.splice(i,1)}
}
const stars=new THREE.Group();
for(let i=0;i<4;i++){const a=i/4*Math.PI*2;stars.add(mesh(new THREE.OctahedronGeometry(.25),M(0xffe14a,{emissive:0x8a6a00}),Math.cos(a)*1.2,0,Math.sin(a)*1.2,false))}
stars.visible=false;scene.add(stars);
const ring=mesh(new THREE.TorusGeometry(1,.22,6,48),new THREE.MeshBasicMaterial({color:0xffa03d}),0,.3,0,false);ring.rotation.x=Math.PI/2;ring.visible=false;scene.add(ring);
const heartM=makeSun();heartM.scale.setScalar(1.8);heartM.visible=false;scene.add(heartM);
interface Boss{body:Body;hp:number;state:string;t:number;dir:number;waveR:number;waveO:THREE.Vector3;stunHint:boolean;
  cleared:boolean;wing:number;spin:number;last:string|null;shots:number;shotT:number;dizzyHint?:boolean}   // the last few are set lazily by resetBoss and the attacks
export const boss={body:{pos:new V(0,0,-268),vel:new V(),r:2.2,h:2.6},hp:3,state:'intro',t:0,dir:0,waveR:-1,waveO:new V(),stunHint:false} as Boss;
export function bossHud(){const el=$('boss');el.style.display=S.zone==='boss'&&!S.bossBeaten&&!['dead','dying'].includes(boss.state)?'flex':'none';el.querySelectorAll('i').forEach((x,i)=>x.className=i<boss.hp?'':'off')}
export function resetBoss(){boss.cleared=false;clearBossMinions();tornado.visible=false;boss.wing=0;boss.spin=0;boss.last=null;boss.hp=3;boss.state='intro';boss.t=2;boss.body.pos.set(0,0,-268);boss.body.vel.set(0,0,0);boss.dir=0;boss.waveR=-1;ring.visible=false;bossM.visible=!S.bossBeaten&&!S.heartOn;bossM.scale.setScalar(3.1);bossM.rotation.set(0,0,0);bossHud()}
late.resetBoss=resetBoss;
function stunBoss(){boss.state='stunned';boss.t=3.5;boss.body.vel.set(0,0,0);S.shake=.6;sfx(90,.6,'sawtooth',.1,.4);if(!boss.stunHint){boss.stunHint=true;toast('¡Está mareado! ¡Salta sobre su lomo brillante!',false,4)}}
function winScreen(){const t=runSeconds();$('winTxt').textContent=`Axo venció al Rey Escarabajo de Obsidiana y llevó el Corazón de los Canales a casa en ${Math.floor(t/60)} min ${t%60} s, con ${P.scales} escamas doradas. En la guarida te espera un tubo de regreso a los canales.`;$('win').classList.remove('hide');if(locked())document.exitPointerLock()}
export function updateBoss(dt){
  const b=boss.body;
  if(S.heartOn){
    heartM.rotation.y+=dt*2;heartM.position.y=2+Math.sin(S.time*2)*.25;
    if(S.zone==='boss'&&heartM.position.distanceTo(P.pos.clone().add(new V(0,.6,0)))<2.4){
      S.heartOn=false;heartM.visible=false;S.bossBeaten=true;jingle();burst(heartM.position,0xffc83d,20,8);showTube(tubeArena);
      toast('¡El Corazón de los Canales!',true,4);setTimeout(winScreen,1500);
    }
  }
  if(S.bossBeaten||S.heartOn||S.zone!=='boss'){ring.visible=false;stars.visible=false;return}
  boss.t-=dt;
  const face=Math.atan2(P.pos.x-b.pos.x,P.pos.z-b.pos.z),hd=Math.hypot(P.pos.x-b.pos.x,P.pos.z-b.pos.z),rage=3-boss.hp;
  let wob=0;
  switch(boss.state){
    case'intro':if(boss.t<=0){boss.state='idle';boss.t=1.2}break;
    case'idle':b.vel.x=b.vel.z=0;boss.dir=lerpAng(boss.dir,face,Math.min(1,dt*4));
      if(boss.t<=0){
        // pick an attack, avoiding the same one twice in a row; the jump slam unlocks after the first hit
        const opts=['charge','wings','tornado'];if(rage>0)opts.push('jump','charge');
        let pick=opts[Math.floor(Math.random()*opts.length)];if(pick===boss.last)pick=opts[(opts.indexOf(pick)+1)%opts.length];boss.last=pick;
        if(pick==='charge'){boss.state='windup';boss.t=.85-rage*.15}
        else if(pick==='jump'){boss.state='crouch';boss.t=.6}
        else if(pick==='tornado'){boss.state='tornadoWind';boss.t=.9;tornado.visible=true;tornado.scale.setScalar(.1);sfx(90,1,'sawtooth',.06,3);hint('tornado','¡Tornado de fuego! Esquívalo: cuando deje de girar quedará mareado.')}
        else{boss.state='wingsOpen';boss.t=.7;sfx(140,.7,'triangle',.06,2);hint('wings','¡Lanza escarabajos! Captura uno con Burbu y embiste al Rey.')}
      }break;
    case'tornadoWind':wob=.08;b.vel.x=b.vel.z=0;tornado.scale.setScalar(Math.min(1,tornado.scale.x+dt*1.2));
      if(boss.t<=0){boss.state='tornado';boss.t=3.2;tornado.scale.setScalar(1);sfx(70,3.2,'sawtooth',.05,1.5)}break;
    case'tornado':{boss.dir=lerpAng(boss.dir,face,Math.min(1,dt*2.2));const sp=7.2+rage*.8;b.vel.x=Math.sin(boss.dir)*sp;b.vel.z=Math.cos(boss.dir)*sp;
      if(boss.t<=0){tornado.visible=false;boss.state='stunned';boss.t=2.4;b.vel.set(0,0,0);if(!boss.dizzyHint){boss.dizzyHint=true;toast('¡Se mareó de tanto girar! ¡Salta sobre su lomo!',false,3)}}}break;
    case'wingsOpen':b.vel.x=b.vel.z=0;if(boss.t<=0){boss.state='wingsLaunch';boss.t=1.3;boss.shots=0;boss.shotT=.2}break;
    case'wingsLaunch':{b.vel.x=b.vel.z=0;boss.dir=lerpAng(boss.dir,face,Math.min(1,dt*4));boss.shotT-=dt;
      const alive=enemies.filter(e=>e.temp&&e.alive).length+bossShots.length,want=Math.min(3,Math.max(0,4-alive+boss.shots));
      if(boss.shotT<=0&&boss.shots<want){launchMinion();boss.shots++;boss.shotT=.35}
      if(boss.t<=0){boss.state='wingsClose';boss.t=.6}}break;
    case'wingsClose':if(boss.t<=0){boss.state='idle';boss.t=1}break;
    case'windup':boss.dir=lerpAng(boss.dir,face,Math.min(1,dt*6));wob=.12;if(boss.t<=0){boss.state='charge';boss.t=2.4;sfx(120,.5,'sawtooth',.08,.5)}break;
    case'charge':{const sp=15+rage*4;b.vel.x=Math.sin(boss.dir)*sp;b.vel.z=Math.cos(boss.dir)*sp;
      const nx=b.pos.x+b.vel.x*dt,nz=b.pos.z+260+b.vel.z*dt;
      if(Math.abs(nx)>15.5||Math.abs(nz)>15.5||boss.t<=0){b.vel.x=b.vel.z=0;boss.state='idle';boss.t=1}}break;
    case'crouch':wob=.06;boss.dir=lerpAng(boss.dir,face,Math.min(1,dt*6));
      if(boss.t<=0){boss.state='air';boss.t=0;const d=Math.min(hd,11)/1.1;b.vel.set(Math.sin(face)*d,17,Math.cos(face)*d);sfx(160,.3,'square',.06,2)}break;
    case'air':if(b.onGround&&boss.t<-.2){boss.state='idle';boss.t=1.3;b.vel.x=b.vel.z=0;boss.waveR=2.2;boss.waveO.copy(b.pos);S.shake=.5;sfx(70,.4,'sawtooth',.1,.5)}break;
    case'stunned':b.vel.x*=.85;b.vel.z*=.85;if(boss.t<=0){boss.state='idle';boss.t=.8}break;
    case'hurt':if(boss.t<=0){if(boss.hp<=0){boss.state='dying';boss.t=2;bossHud()}else{boss.state='idle';boss.t=.6}}break;
    case'dying':
      if(!boss.cleared){boss.cleared=true;clearBossMinions();tornado.visible=false}
      bossM.rotation.y+=dt*10;bossM.scale.setScalar(3.1*Math.max(.05,boss.t/2));
      if(Math.random()<.3)burst(b.pos.clone().add(new V((Math.random()-.5)*3,1.5,(Math.random()-.5)*3)),0x1c1426,3,6);
      if(boss.t<=0){boss.state='dead';if(!S.finished)S.finished=performance.now();bossM.visible=false;stars.visible=false;S.heartOn=true;heartM.visible=true;heartM.position.set(0,2,-260);toast('¡Venciste al Rey! ¡Toma el Corazón de los Canales!',true,4);bossHud()}
      return;
  }
  const hovering=boss.state==='wingsOpen'||boss.state==='wingsLaunch';
  if(hovering)b.vel.y=(1.6-b.pos.y)*5;else b.vel.y=Math.max(-40,b.vel.y-G*dt);
  moveBody(b,dt);
  b.pos.x=Math.max(-15.5,Math.min(15.5,b.pos.x));b.pos.z=Math.max(-275.5,Math.min(-244.5,b.pos.z));
  if((boss.state==='charge'||boss.state==='tornado')&&b.hitWall){tornado.visible=false;stunBoss()}
  // spin, wings and tornado visuals
  const spinning=boss.state==='tornado'||boss.state==='tornadoWind';
  boss.spin=(boss.spin||0)+dt*(boss.state==='tornado'?16:boss.state==='tornadoWind'?7:0);
  boss.wing=(boss.wing||0)+((hovering?1:0)-(boss.wing||0))*Math.min(1,dt*6);
  bossWings.forEach((w,i)=>{const s=i?1:-1;w.scale.setScalar(.05+.95*boss.wing);w.rotation.z=s*(.2+Math.sin(S.time*24)*.45*boss.wing)});
  if(tornado.visible){
    tornado.position.set(b.pos.x,b.pos.y,b.pos.z);tCones.forEach((c,i)=>c.rotation.y+=dt*(i%2?-9:12));
    tFlames.forEach(t=>{t.a+=dt*9;t.y=(t.y+dt*3)%5.6;const rr=1.3+t.y/6*2;t.fl.position.set(Math.cos(t.a)*rr,t.y,Math.sin(t.a)*rr);t.fl.rotation.z=-t.a})
  }
  // thrown beetles: arc through the air, land and join the fight (they vanish after a while)
  for(let i=bossShots.length-1;i>=0;i--){
    const s=bossShots[i];s.t+=dt;const u=Math.min(1,s.t/s.dur);
    s.m.position.lerpVectors(s.from,s.to,u);s.m.position.y+=7*4*u*(1-u);s.m.rotation.x+=dt*10;
    if(u>=1){scene.remove(s.m);bossShots.splice(i,1);const e=enemy('beetle',s.to.x,0,s.to.z);e.temp=true;e.life=16;e.home.copy(s.to);burst(s.to.clone().add(new V(0,.3,0)),0x5d5163,6,4);S.shake=.15;sfx(110,.15,'square',.06,.5)}
  }
  // model
  bossM.position.copy(b.pos);
  bossM.rotation.y=(spinning?boss.spin:boss.dir)+(wob?Math.sin(S.time*60)*wob:0);
  bossM.rotation.z=boss.state==='stunned'?Math.sin(S.time*8)*.15:0;
  bossM.visible=boss.state!=='hurt'||Math.floor(S.time*14)%2===0;
  weak.material.emissiveIntensity=boss.state==='stunned'?1.2+Math.sin(S.time*12)*.6:.3;
  stars.visible=boss.state==='stunned';stars.position.set(b.pos.x,b.pos.y+3.8,b.pos.z);stars.rotation.y+=dt*4;
  // shockwave
  if(boss.waveR>0){
    boss.waveR+=dt*11;ring.visible=true;ring.position.set(boss.waveO.x,.3,boss.waveO.z);ring.scale.set(boss.waveR,boss.waveR,1);
    const pd=Math.hypot(P.pos.x-boss.waveO.x,P.pos.z-boss.waveO.z);
    if(P.pos.y<.5&&Math.abs(pd-boss.waveR)<.9)hurt(boss.waveO);
    if(boss.waveR>22){boss.waveR=-1;ring.visible=false}
  }
  // contact
  const dx=P.pos.x-b.pos.x,dz=P.pos.z-b.pos.z,dd=Math.hypot(dx,dz)||1;
  if(dd<b.r+P.r&&P.pos.y<b.pos.y+b.h&&P.pos.y+P.h>b.pos.y){
    const onTop=P.vel.y<-1&&P.pos.y>b.pos.y+b.h*.55;
    if(P.capture&&P.capture.type==='beetle'&&!['stunned','hurt','intro'].includes(boss.state)){
      release();stunBoss();P.vel.set(dx/dd*10,9,dz/dd*10);toast('¡Embestido! ¡Ahora salta sobre su lomo brillante!');
    }else if(boss.state==='tornado'||boss.state==='tornadoWind'){
      hurt(b.pos,1);P.pos.x=b.pos.x+dx/dd*(b.r+P.r+.2);P.pos.z=b.pos.z+dz/dd*(b.r+P.r+.2);
    }else if(onTop&&boss.state==='stunned'&&!P.capture){
      boss.hp--;boss.state='hurt';boss.t=1.1;P.vel.y=17;P.pound=null;P.bounce=true;S.shake=.5;
      sfx(220,.3,'square',.09,.4);sfx(110,.4,'sawtooth',.08,.5,.1);burst(b.pos.clone().add(new V(0,2.5,0)),0xff7a3d,12,7);bossHud();
    }else if(onTop){P.vel.y=13;P.pound=null;sfx(380,.1,'square',.05,1.5)}
    else{
      if(!['stunned','hurt','intro'].includes(boss.state))hurt(b.pos);
      P.pos.x=b.pos.x+dx/dd*(b.r+P.r);P.pos.z=b.pos.z+dz/dd*(b.r+P.r);
    }
  }
}
