import { S, enemies, parts, scales, suns } from '../core/state';
import { $, V, lerpAng } from '../core/util';
import { G, WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { croak, jingle, sfx } from '../audio/sfx';
import { joy } from '../core/pointer';
import { terrainH } from '../world/terrain';
import { moveBody, solids } from '../core/physics';
import { P, STATS, WASP_CEIL, WASP_FLIGHT, axo, axoFace } from './player';
import { axoLand, updateAxoMotion } from './axo-motion';
import { crocAfloat } from './crocs';
import { B, animBurbu, bub } from './companion';
import { hint, toast } from '../ui/toast';
import { hud } from '../ui/hud';
import { breakCrate, burst, capture, hurt, poundImpact, release } from './actions';
import { PILLAR_Y } from '../world/landmarks';
import { PILLAR_XZ } from '../world/layout';
import { tideAt, tideStrength, waveH } from '../world/water';
import { showTube, tubeArena, tubeWorld } from '../world/tubes';
import { caveRespawnPoint, caveTube } from '../world/cave';
import { boss, bossM } from './boss';
import { enterTube } from '../world/warp';
import { JUMP, LETGO, POUND, THROW, down, hit } from '../core/input';

export function updatePlayer(dt){
  const kind=P.capture?P.capture.type:'axo',st=STATS[kind];
  if(down('ArrowLeft'))S.yaw+=2.2*dt;if(down('ArrowRight'))S.yaw-=2.2*dt;
  if(down('ArrowUp'))S.pitch=Math.max(-.25,S.pitch-1.5*dt);if(down('ArrowDown'))S.pitch=Math.min(1.25,S.pitch+1.5*dt);
  let ix=(down('KeyD')?1:0)-(down('KeyA')?1:0)+joy.x,iz=(down('KeyW')?1:0)-(down('KeyS')?1:0)+joy.y;
  const il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il}
  const wx=-Math.sin(S.yaw)*iz+Math.cos(S.yaw)*ix,wz=-Math.cos(S.yaw)*iz-Math.sin(S.yaw)*ix;

  if(hit(...POUND)&&P.onGround&&P.ground&&P.ground.tube){enterTube([tubeWorld,tubeArena,caveTube].find(t=>t.s===P.ground)!);return}
  const surf=WATER_Y+(S.zone==='world'?waveH(P.pos.x,P.pos.z):0);
  const inWater=S.zone==='world'&&P.pos.y<surf-.5;
  if(inWater&&P.capture&&P.capture.type!=='croc'){release();toast('Tu criatura no sabe nadar, así que Axo se baja.')}
  if(inWater&&!P.swim&&!P.capture)hint('water','¡Los ajolotes respiran bajo el agua! Mantén Shift para bucear y Espacio para subir.');
  P.swim=inWater&&!P.capture;
  if(P.swim){
    P.pound=null;P.chain=0;
    // the tide drags Axo along; it fades with depth, so diving is a way to escape it
    const depth=Math.max(0,surf-.75-P.pos.y),cf=Math.max(.15,1-depth/4),cur=tideAt(P.pos.x,P.pos.z);
    const k=Math.min(1,dt*4);P.vel.x+=(wx*6+cur.x*cf-P.vel.x)*k;P.vel.z+=(wz*6+cur.z*cf-P.vel.z)*k;
    if(Math.abs(tideStrength())>2.5&&depth<1.5)hint('tide','¡La marea te arrastra! Nada a favor para ir más rápido, o bucea hondo, donde hay más calma.');
    const nearTop=P.pos.y>surf-1.3;
    if(hit(...JUMP)&&nearTop){P.vel.y=13;sfx(420,.12,'sine',.06,1.6)}
    else if(down(...POUND))P.vel.y+=(-6-P.vel.y)*Math.min(1,dt*5);
    else if(down(...JUMP))P.vel.y+=(5-P.vel.y)*Math.min(1,dt*4);
    else{P.vel.y+=(surf-.75-P.pos.y)*10*dt;P.vel.y*=1-Math.min(1,dt*3)}
  }else{
    if(P.pound==='hang'){P.vel.set(0,0,0);P.poundT-=dt;if(P.poundT<=0){P.pound='fall';P.vel.y=-36}}
    else{
      // a crocodile rides the water surface (no gravity, no diving); everyone else falls normally
      const afloat=kind==='croc'&&crocAfloat(P.pos.x,P.pos.z);
      if(afloat)P.vel.y=Math.max(-8,Math.min(8,(surf-.28-P.pos.y)*8));
      else{
        P.vel.y=Math.max(-40,P.vel.y-G*dt);
        if(!down(...JUMP)&&P.vel.y>0&&!P.bounce)P.vel.y-=G*dt*1.3;
      }
      // wasp: holding Space in the air beats the wings, rising gently while the energy lasts
      // remember the last ground height in every form, so a wasp caught in mid-air still gets a sane ceiling
      if(P.onGround)P.flyBase=P.pos.y;
      if(kind==='wasp'){
        if(!P.onGround&&!P.pound&&down(...JUMP)&&P.energy>0){
          // cancel this frame's gravity first, otherwise the pull toward the climb speed only slows the fall
          // climb speed eases to 0 near the ceiling, so the wasp levels off and hovers there
          const climb=Math.min(4.5,Math.max(0,(P.flyBase+WASP_CEIL-P.pos.y)*3));
          P.vel.y+=G*dt;P.vel.y+=(climb-P.vel.y)*Math.min(1,dt*6);P.energy=Math.max(0,P.energy-dt/WASP_FLIGHT);
        }else if(P.onGround)P.energy=Math.min(1,P.energy+dt);
      }
      const ctrl=afloat?5:P.onGround?12:4.5,sp=P.pound?0:afloat?st.water!:st.speed;
      P.vel.x+=(wx*sp-P.vel.x)*Math.min(1,ctrl*dt);P.vel.z+=(wz*sp-P.vel.z)*Math.min(1,ctrl*dt);
      // crocodile bite: E starts a short forward lunge (the damage is dealt by the crocodile's own update)
      P.biteCd-=dt;
      if(kind==='croc'&&hit(...THROW)&&P.biteCd<=0){P.lunge=.3;P.biteCd=1.1;sfx(110,.2,'sawtooth',.09,.5)}
      if(P.lunge>0){P.lunge-=dt;P.vel.x=Math.sin(P.yaw)*16;P.vel.z=Math.cos(P.yaw)*16}
    }
    if(hit(...JUMP)&&(P.onGround||P.coyote>0)&&!P.pound){
      const spd=Math.hypot(P.vel.x,P.vel.z);
      P.chain=(kind==='axo'&&S.time-P.landT<.25&&spd>4)?Math.min(P.chain+1,2):0;
      P.vel.y=st.jump[P.chain];P.onGround=false;P.coyote=0;P.bounce=false;
      const cap=P.capture;
      if(cap&&cap.type==='frog'){croak(.35,0,cap.pitch||1);cap.puff=1}else sfx(300+P.chain*120,.15,'square',.05,1.8);
      if(P.chain===2)toast('¡Salto triple!',false,1);
    }
    if(hit(...POUND)&&!P.onGround&&!P.pound&&kind==='axo'){P.pound='hang';P.poundT=.22;sfx(600,.2,'triangle',.05,.5)}
  }
  if(hit(...LETGO))release();

  const was=P.onGround,vy=P.vel.y;
  moveBody(P,dt);
  if(P.onGround&&!was){
    P.landT=S.time;axoLand(Math.min(1,-vy/30));P.bounce=false;
    if(P.pound==='fall')poundImpact();
    P.pound=null;
  }
  if(P.onGround)P.coyote=.1;else P.coyote-=dt;
  if(P.ground&&P.ground.tube)hint('tube','¡Pulsa Shift (PICADA) para bajar por el tubo!');
  if(S.zone==='cave'&&P.pos.y<-2){P.invuln=0;hurt(P.pos.clone().add(new V(0,0,1)));if(S.zone==='cave'){P.pos.copy(caveRespawnPoint());P.vel.set(0,0,0)}toast('¡Quema, quema! Aléjate de la lava.',false,2)}
  if(S.zone==='boss'&&P.pos.y<-2.5){P.invuln=0;hurt(P.pos.clone().add(new V(0,0,1)));P.pos.set(0,0,-248);P.vel.set(0,0,0);toast('¡Quema, quema! Aléjate de la lava.',false,2)}
  if(P.hitHead&&P.hitHead.crate==='wood')breakCrate(P.hitHead);
  if(kind==='beetle'&&P.hitWall&&P.hitWall.crate)breakCrate(P.hitWall);
  if(kind==='axo'&&P.hitWall&&P.hitWall.crate==='stone')hint('stone','¡Demasiado dura! Algo con un caparazón resistente podría romperla.');
  if(kind==='axo'&&Math.hypot(P.pos.x-PILLAR_XZ[0],P.pos.z-PILLAR_XZ[1])<4&&P.pos.y<PILLAR_Y+3)hint('pillar','Demasiado alto… ¡las ranas de por aquí saltan muchísimo!');

  const spd=Math.hypot(P.vel.x,P.vel.z);
  if(spd>.6)P.yaw=lerpAng(P.yaw,Math.atan2(P.vel.x,P.vel.z),Math.min(1,dt*12));
  P.invuln=Math.max(0,P.invuln-dt);

  // axolotl animation
  axo.g.position.copy(P.pos);axo.g.rotation.y=P.yaw;
  axoFace();updateAxoMotion(dt,P.onGround,P.swim);
  axo.g.visible=!P.capture&&!(P.invuln>0&&Math.floor(S.time*16)%2);
  updateEnergyHud(kind==='wasp');
}
// small flight-energy pill, only shown while riding a wasp
let energyShown=false;
function updateEnergyHud(show: boolean){
  const el=$('energy');
  if(show!==energyShown){energyShown=show;el.style.display=show?'flex':'none'}
  if(!show)return;
  const f=$('energyFill');f.style.transform=`scaleX(${P.energy})`;f.style.background=P.energy<.25?'#ff6f9a':'';
}
export function updateBubble(dt){
  const up=new V(0,1,0);
  if(hit(...THROW)&&B.state==='idle'&&!P.capture){
    B.state='out';B.t=.3;B.dir.set(Math.sin(P.yaw),0,Math.cos(P.yaw));
    B.pos.copy(P.pos).addScaledVector(up,.8).addScaledVector(B.dir,.6);sfx(700,.12,'sine',.06,.5);
  }
  if(B.state==='idle'){
    const t=P.pos.clone().add(new V(-Math.sin(P.yaw)*.15,2.05+Math.sin(S.time*3)*.08,-Math.cos(P.yaw)*.15));
    B.pos.lerp(t,Math.min(1,dt*14));
  }else if(B.state==='out'||B.state==='hover'){
    if(B.state==='out'){
      B.pos.addScaledVector(B.dir,28*dt);B.t-=dt;
      if(S.zone==='world'&&B.pos.y<terrainH(B.pos.x,B.pos.z)+.3){B.pos.y=terrainH(B.pos.x,B.pos.z)+.3;B.t=0}
      for(const s of solids){if(s.dead||s.tree&&false)continue;
        if(B.pos.x>s.min.x-.3&&B.pos.x<s.max.x+.3&&B.pos.y>s.min.y-.3&&B.pos.y<s.max.y+.3&&B.pos.z>s.min.z-.3&&B.pos.z<s.max.z+.3){
          if(s.crate==='wood')breakCrate(s);B.pos.addScaledVector(B.dir,-28*dt);B.t=0;break}}
      if(B.t<=0){B.state='hover';B.t=down(...THROW)?1.6:.9}
    }else{B.t-=dt;if(down(...THROW))B.t=Math.max(B.t,.05);if(B.t<=0||B.held>2.2){B.state='back'}B.held=(B.held||0)+dt}
    for(const e of enemies){
      if(!e.alive||e.captured||e.stun>0)continue;
      if(B.pos.distanceTo(e.body.pos.clone().addScaledVector(up,e.body.h/2))<e.body.r+.55){capture(e);return}
    }
    if(S.zone==='boss'&&!S.bossBeaten&&bossM.visible&&Math.hypot(B.pos.x-boss.body.pos.x,B.pos.z-boss.body.pos.z)<boss.body.r+.5&&B.pos.y<boss.body.pos.y+boss.body.h){
      B.state='back';hint('bosscap','¡El Rey es demasiado grande para capturarlo! Captura a uno de sus escarabajos y embístelo.');
    }
    // bounce on Burbu
    if(P.vel.y<0&&!P.onGround&&!P.capture&&Math.hypot(P.pos.x-B.pos.x,P.pos.z-B.pos.z)<1.1&&P.pos.y>B.pos.y-.2&&P.pos.y<B.pos.y+.9){
      P.vel.y=17;P.pound=null;P.bounce=true;P.chain=0;B.state='back';sfx(500,.18,'sine',.08,2);toast('¡Rebote de burbuja!',false,1);
    }
  }else if(B.state==='back'){
    const t=P.pos.clone().add(new V(0,1.4,0)),d=t.sub(B.pos),l=d.length();
    if(l<.8){B.state='idle';B.held=0}else B.pos.addScaledVector(d.normalize(),Math.min(l,32*dt));
  }
  if(B.state!=='idle')B.held=B.state==='back'?0:B.held;
  bub.position.copy(B.pos);
  const w=1+Math.sin(S.time*9)*.06;bub.scale.set(w,2-w,w);
  animBurbu(dt);
}
export function updateItems(dt){
  const c=P.pos.clone().add(new V(0,.6,0));
  for(const s of scales){
    if(s.taken)continue;s.m.rotation.z+=dt*3;
    if(s.m.position.distanceTo(c)<1.25){s.taken=true;scene.remove(s.m);P.scales++;sfx(988,.08,'square',.04);sfx(1319,.12,'square',.04,0,.06);
      P.heartAcc++;if(P.heartAcc>=15){P.heartAcc=0;if(P.hp<3){P.hp=Math.min(3,P.hp+1);toast('+1 corazón')}}hud()}
  }
  for(const s of suns){
    if(s.taken||s.hidden)continue;
    s.m.rotation.y+=dt*2;s.m.position.y=s.base.y+Math.sin(S.time*2)*.2;s.beam.material.opacity=.14+Math.sin(S.time*3)*.05;
    if(s.m.position.distanceTo(c)<1.7){
      s.taken=true;scene.remove(s.m);scene.remove(s.beam);jingle();burst(s.m.position,0x1fc79c,14,7);
      const n=suns.filter(x=>x.taken).length;toast(`Sol de Jade ${n}/5 · ${s.name}`,true,3.5);hud();
      if(n===5&&!S.won){S.won=true;setTimeout(()=>{showTube(tubeWorld);sfx(150,.8,'sine',.08,2);toast('Apareció un tubo de jade en la cima de la pirámide… ¡algo grande espera abajo!',true,5)},2200)}
    }
  }
  for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;p.v.y-=G*dt;p.m.position.addScaledVector(p.v,dt);p.m.rotation.x+=dt*8;if(p.life<=0){scene.remove(p.m);parts.splice(i,1)}}
}
