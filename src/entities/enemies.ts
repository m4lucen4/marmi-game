import { S, enemies } from '../core/state';
import { V, lerpAng } from '../core/util';
import { G, WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { croak, sfx } from '../audio/sfx';
import { playSample } from '../audio/samples';

// recorded croak volume at point-blank range (the synthesised fallback uses .32)
const FROG_SAMPLE_VOL = .5;
import { gy } from '../world/terrain';
import { main, pyr } from '../world/layout';
import { groundBelow, moveBody } from '../core/physics';
import { frogRig, makeBeetle, makeCrown, makeFrog } from './characters';
import { resetFrogMotion, updateFrogMotion } from './frog-motion';
import { P } from './player';
import { hint } from '../ui/toast';
import { burst, hurt, kill } from './actions';
import type { Enemy } from '../core/types';

export function enemy(type: 'frog'|'beetle',x,y,z){
  const m=type==='frog'?makeFrog():makeBeetle(),crown=makeCrown(type==='frog'?1.05:1.0);(type==='frog'?frogRig(m).body:m).add(crown);scene.add(m);   // a frog's crown follows its posed body
  const e={type,mesh:m,crown,home:new V(x,y,z),body:{pos:new V(x,y,z),vel:new V(),r:type==='frog'?.55:.7,h:.9},alive:true,dir:Math.random()*6.3,t:Math.random()*2,stun:0,respawn:0,captured:false} as Enemy;   // hideT and life are only set once an enemy dies / is a temporary minion
  enemies.push(e);return e;
}
// main-island spawns are scaled with the island; pyramid-island ones move with the pyramid
[[-10,-7],[-18,-6],[-4,-15]].forEach(([x,z])=>{const[mx,mz]=main(x,z);enemy('frog',mx,0,mz)});
[[6,8],[-9,13]].forEach(([x,z])=>{const[mx,mz]=main(x,z);enemy('beetle',mx,0,mz)});
[[67.5,8],[50,-3]].forEach(([x,z])=>{const[px,pz]=pyr(x,z);enemy('beetle',px,0,pz)});
// more horned beetles patrolling the islands
[[-14,4],[14,14],[3,-17],[-18,16]].map(([x,z])=>main(x,z)).concat([[46,21],[64,-1]].map(([x,z])=>pyr(x,z))).forEach(([x,z])=>enemy('beetle',x,gy(x,z),z));
enemy('beetle',-12,0,-262);enemy('beetle',12,0,-258); // the King's guards
export function updateEnemies(dt){
  for(let i=enemies.length-1;i>=0;i--)if(enemies[i].gone)enemies.splice(i,1);   // drop expired boss minions
  for(const e of enemies){
    const b=e.body,m=e.mesh;
    if(e.temp&&e.alive&&!e.captured){e.life-=dt;if(e.life<=0){e.alive=false;e.hideT=.01;burst(b.pos.clone().add(new V(0,.4,0)),0x5d5163,5,3)}}
    if(!e.alive){
      if(e.hideT>0){e.hideT-=dt;if(e.hideT<=0)m.visible=false}
      if(e.temp){if(e.hideT<=0){e.gone=true;scene.remove(m)}continue}
      e.respawn-=dt;if(e.respawn<=0){e.alive=true;m.visible=true;m.scale.set(1,1,1);b.pos.copy(e.home);b.vel.set(0,0,0);resetFrogMotion(e)}
      continue;
    }
    if(e.captured){
      m.position.copy(P.pos);m.rotation.y=P.yaw;
      if(e.type==='frog'){m.rotation.z=0;m.scale.set(1,1,1);e.puff=Math.max(0,(e.puff||0)-dt*2.5);updateFrogMotion(e,dt,P,P.yaw,P.onGround,Infinity)}
      else{m.rotation.z=Math.sin(S.time*30)*.04*Math.min(1,Math.hypot(P.vel.x,P.vel.z)/6)}
      continue;
    }
    m.rotation.z=0;m.scale.set(1,1,1);
    const toP=new V(P.pos.x-b.pos.x,0,P.pos.z-b.pos.z),dist=toP.length();
    if(e.stun>0){e.stun-=dt;m.rotation.y+=dt*6;b.vel.x*=.9;b.vel.z*=.9}
    else if(e.type==='beetle'){
      const chase=!P.capture&&!P.swim&&dist<9&&Math.abs(P.pos.y-b.pos.y)<2;
      let sp=1.8;
      if(chase){e.dir=Math.atan2(toP.x,toP.z);sp=4.2}
      else{e.t-=dt;if(e.t<0){e.t=2+Math.random()*2;e.dir=Math.random()*6.3;e.walk=Math.random()<.75}
        if(b.pos.distanceTo(e.home)>5)e.dir=Math.atan2(e.home.x-b.pos.x,e.home.z-b.pos.z);if(!e.walk)sp=0}
      const ax=b.pos.x+Math.sin(e.dir)*1.1,az=b.pos.z+Math.cos(e.dir)*1.1;
      if(b.onGround&&!groundBelow(ax,az,b.pos.y)){e.dir+=Math.PI;sp=0}
      b.vel.x=Math.sin(e.dir)*sp;b.vel.z=Math.cos(e.dir)*sp;
      m.rotation.y=lerpAng(m.rotation.y,e.dir,Math.min(1,dt*8));
    }else{
      if(b.onGround){
        b.vel.x=b.vel.z=0;e.t-=dt;
        if(e.t<0){
          e.t=1.4+Math.random()*1.5;let d=Math.random()*6.3;
          if(b.pos.distanceTo(e.home)>4)d=Math.atan2(e.home.x-b.pos.x,e.home.z-b.pos.z);
          if(groundBelow(b.pos.x+Math.sin(d)*2.2,b.pos.z+Math.cos(d)*2.2,b.pos.y)){e.dir=d;b.vel.set(Math.sin(d)*3,8,Math.cos(d)*3)}
        }
      }
      m.rotation.y=lerpAng(m.rotation.y,e.dir,Math.min(1,dt*8));
      // croak now and then; louder the closer Axo is, panned to the side the frog is on
      e.croakT=(e.croakT??Math.random()*3)-dt;
      if(e.croakT<=0){
        e.croakT=2.2+Math.random()*4;e.pitch=e.pitch||.85+Math.random()*.35;
        const dx=b.pos.x-P.pos.x,dz=b.pos.z-P.pos.z,d=Math.hypot(dx,dz);
        if(S.running&&S.zone==='world'&&d<22){
          const pan=(dx*Math.cos(S.yaw)-dz*Math.sin(S.yaw))/(d||1);
          const near=Math.pow(1-d/22,1.6);
          // recorded croak; the synthesised one covers the moment before the sample is decoded.
          // Each frog waits for its own clip to finish so its croaks never overlap.
          const len=playSample('frogCroak',FROG_SAMPLE_VOL*near,pan*.8,e.pitch);
          if(len>0)e.croakT=Math.max(e.croakT,len+.8+Math.random()*2);
          else croak(.32*near,pan*.8,e.pitch);
          e.puff=1;
          if(d<10)hint('frogs','¿Oyes eso? ¡Croac! Hay ranas cerca.');
        }
      }
    }
    if(e.type==='frog')e.puff=Math.max(0,(e.puff||0)-dt*2.5);
    b.vel.y=Math.max(-40,b.vel.y-G*dt);
    moveBody(b,dt);
    if(e.type==='beetle'&&b.hitWall)e.dir+=Math.PI*(.6+Math.random()*.8);
    if(b.pos.y<WATER_Y-.4){b.pos.copy(e.home);b.vel.set(0,0,0);resetFrogMotion(e)}
    m.position.copy(b.pos);
    // posed after the physics, so takeoff and landing are seen on the frame they happen
    if(e.type==='frog')updateFrogMotion(e,dt,b,m.rotation.y,!!b.onGround,e.stun>0?Infinity:e.t);
    // contact with player
    const dx=P.pos.x-b.pos.x,dz=P.pos.z-b.pos.z,hd=Math.hypot(dx,dz);
    if(hd<b.r+P.r&&P.pos.y<b.pos.y+b.h&&P.pos.y+P.h>b.pos.y){
      if(P.capture&&(P.capture.type==='porc'||(P.capture.type==='beetle'&&e.type==='beetle'))){kill(e);continue}   // a charging beetle and a spiky porcupine defeat what they touch
      const onTop=P.vel.y<-1&&P.pos.y>b.pos.y+b.h*.45;
      if(!P.capture&&e.type==='beetle'&&e.stun<=0&&!onTop){hurt(b.pos,.5);continue}
      if(onTop&&!P.capture){if(e.type==='beetle')kill(e);P.vel.y=13;P.pound=null;sfx(380,.1,'square',.05,1.5);continue}
      const push=(b.r+P.r-hd)/(hd||1);P.pos.x+=dx*push;P.pos.z+=dz*push;
    }
  }
}
