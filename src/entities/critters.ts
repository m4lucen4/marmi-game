import * as THREE from 'three';
import { S } from '../core/state';
import { V, lerpAng } from '../core/util';
import { G, WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { sfx } from '../audio/sfx';
import { gy, terrainH } from '../world/terrain';
import { main, pyr } from '../world/layout';
import { groundBelow, moveBody } from '../core/physics';
import { P } from './player';
import { B } from './companion';
import { hint } from '../ui/toast';
import { hud } from '../ui/hud';
import { burst, capture, hurt } from './actions';
import { makeCrown } from './characters';
import type { Porcupine, Wasp } from '../core/types';

/* ---------- island critters: wasps that dive-bomb and porcupines that roll ---------- */
type Critter=Wasp|Porcupine;
const critters: Critter[]=[];
function critterKill(c: Critter){
  c.dead=true;c.respawn=14;c.m.g.scale.set(1.2,.25,1.2);c.hideT=.4;
  burst(c.pos.clone().add(new V(0,.4,0)),c.type==='wasp'?0xffc200:0x7a5a3c,7,5);sfx(300,.15,'square',.06,.3);P.scales++;hud();
}
/** A captured critter has no AI: its mesh rides the player and shows the form's animation. */
function followPlayer(c: Critter,dt: number){
  const spd=Math.hypot(P.vel.x,P.vel.z);
  if(c.type==='wasp'){
    const g=c.m.g;
    c.pos.set(P.pos.x,P.pos.y+.5,P.pos.z);
    g.position.copy(c.pos);g.rotation.y=P.yaw;
    g.rotation.x+=(THREE.MathUtils.clamp(-P.vel.y*.03,-.4,.4)+Math.min(.3,spd*.025)-g.rotation.x)*Math.min(1,dt*8);
    const rate=P.onGround?8:55;
    c.m.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*Math.sin(S.time*rate+i)*(P.onGround?.25:.7));
    return;
  }
  const m=c.m;
  c.body.pos.copy(P.pos);
  const rolling=spd>1.5;
  m.ball.scale.lerp(rolling?new V(.85,.95,.8):new V(1,1,1),Math.min(1,dt*12));
  if(rolling)m.ball.rotation.x+=dt*spd*1.6;else{m.ball.rotation.x%=Math.PI*2;m.ball.rotation.x*=1-Math.min(1,dt*8)}
  m.ball.rotation.z=0;
  m.feet.forEach((f,i)=>{f.visible=!rolling;f.position.y=.1+Math.abs(Math.sin(S.time*8+i*1.6))*.05*(spd>.5?1:0)});
  m.g.position.copy(P.pos);m.g.rotation.y=P.yaw;
}
function makeWasp(){
  const g=new THREE.Group(),yel=M(0xffc200,{flatShading:false,roughness:.4}),blk=M(0x1a1a1a,{flatShading:false,roughness:.4});
  const ab=mesh(new THREE.SphereGeometry(.32,16,12),yel,0,0,-.38);ab.scale.set(1,.95,1.5);g.add(ab);
  for(const z of[-.25,-.48])g.add(Object.assign(mesh(new THREE.TorusGeometry(.29,.06,8,20),blk,0,0,z,false),{}));
  g.children.slice(-2).forEach((t,i)=>{t.scale.set(1.02-i*.08,.97-i*.08,1)});
  const sting=mesh(new THREE.ConeGeometry(.06,.3,6),blk,0,-.02,-.95,false);sting.rotation.x=-Math.PI/2;g.add(sting);
  g.add(mesh(new THREE.SphereGeometry(.2,12,10),blk,0,.02,.02));
  g.add(mesh(new THREE.SphereGeometry(.19,12,10),yel,0,.04,.32));
  for(const s of[-1,1]){
    const e=mesh(new THREE.SphereGeometry(.09,10,8),M(0x7a1020,{emissive:0x3a0008,roughness:.2,flatShading:false}),s*.11,.09,.41,false);e.scale.set(.8,1.1,.7);g.add(e);
    const an=mesh(new THREE.CylinderGeometry(.012,.015,.32,4),blk,s*.07,.3,.42,false);an.rotation.set(.5,0,-s*.35);g.add(an);
  }
  const wings: THREE.Group[]=[];
  for(const s of[-1,1]){
    const p=new THREE.Group();p.position.set(s*.12,.18,0);g.add(p);
    const w=mesh(new THREE.CircleGeometry(.42,14),new THREE.MeshStandardMaterial({color:0xe8f6ff,transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false,roughness:.1}),s*.36,.02,-.08,false);
    w.rotation.x=-Math.PI/2;w.scale.set(1,.45,1);p.add(w);wings.push(p);
  }
  const crown=makeCrown(.75);g.add(crown);
  scene.add(g);return{g,wings,crown};
}
function makePorc(){
  const g=new THREE.Group(),ball=new THREE.Group();ball.position.y=.5;g.add(ball);
  const fur=M(0x7a5a3c,{flatShading:false}),face=M(0xd9b48a,{flatShading:false});
  const body=mesh(new THREE.SphereGeometry(.55,16,12),fur,0,0,0);body.scale.set(1,.85,1.15);ball.add(body);
  const snout=mesh(new THREE.SphereGeometry(.24,12,10),face,0,-.08,.52);snout.scale.set(1,.85,1.2);ball.add(snout);
  ball.add(mesh(new THREE.SphereGeometry(.06,8,6),M(0x1a1a1a),0,-.04,.8,false));
  for(const s of[-1,1]){ball.add(mesh(new THREE.SphereGeometry(.06,8,6),M(0x111111),s*.17,.08,.6,false));ball.add(mesh(new THREE.SphereGeometry(.07,8,6),fur,s*.24,.24,.42,false))}
  // quills fan out over the back, each pointing away from the body; light tips
  const qGeo=new THREE.ConeGeometry(.035,.45,4),qA=M(0x3a2a1c),qB=M(0xf2ead8),up=new V(0,1,0);
  for(let i=0;i<54;i++){
    const u=Math.random()*2-1,a=Math.random()*Math.PI*2;let d=new V(Math.sqrt(1-u*u)*Math.cos(a),Math.abs(u)*.9+.1,Math.sqrt(1-u*u)*Math.sin(a)).normalize();
    if(d.z>.55)d.z=.55-(d.z-.55);d.normalize();
    const q=mesh(qGeo,i%3?qA:qB,d.x*.5,d.y*.45,d.z*.55,false);q.position.addScaledVector(d,.15);
    q.quaternion.setFromUnitVectors(up,d);ball.add(q);
  }
  const feet: THREE.Mesh[]=[];[[.3,.3],[-.3,.3],[.3,-.3],[-.3,-.3]].forEach(([x,z])=>{const f=mesh(new THREE.SphereGeometry(.12,8,6),M(0x5a3f28),x,.1,z,false);f.scale.y=.6;g.add(f);feet.push(f)});
  const crown=makeCrown(1.35);g.add(crown);
  scene.add(g);return{g,ball,feet,crown};
}
[main(-11,8),main(12,-13),main(-16,18),pyr(63,0),main(3,18)].forEach(([x,z],i)=>{const home=new V(x,gy(x,z)+2.6,z);
  const mw=makeWasp();
  const w: Wasp={type:'wasp',m:mw,crown:mw.crown,home,pos:home.clone(),vel:new V(),state:'hover',t:0,cd:Math.random()*2,ph:i*1.3,respawn:0,hideT:0,
    body:{pos:home.clone(),vel:new V(),r:.5,h:.9},captured:false,stun:0};
  // released: it drops its attack and flutters back home while dazed
  w.onRelease=()=>{w.pos.copy(w.body.pos);w.pos.y+=.5;w.state='climb';w.cd=Math.max(w.cd,w.stun)};
  critters.push(w)});
[main(-6,-9),main(16,2),main(-20,-12),pyr(48,0)].forEach(([x,z],i)=>{
  const mp=makePorc(),b={pos:new V(x,gy(x,z),z),vel:new V(),r:.6,h:.85};
  const p: Porcupine={type:'porc',m:mp,crown:mp.crown,home:new V(x,gy(x,z),z),pos:b.pos,body:b,state:'walk',t:0,dir:i*2,roll:0,respawn:0,hideT:0,captured:false,stun:0};
  // released: dizzy and squashable like after a Burbu hit used to leave it
  p.onRelease=()=>{p.state='dizzy';p.t=p.stun;p.dir=P.yaw};
  critters.push(p)});
/** Crocodile bite: defeats every free critter whose position satisfies `inReach`. */
export function biteCritters(inReach: (x: number,z: number,y: number)=>boolean){
  for(const c of critters)if(!c.dead&&!c.captured&&inReach(c.pos.x,c.pos.z,c.pos.y))critterKill(c);
}
export function updateCritters(dt){
  for(const c of critters){
    const m=c.m;
    if(c.dead){
      if(c.hideT>0){c.hideT-=dt;if(c.hideT<=0)m.g.visible=false}
      c.respawn-=dt;if(c.respawn<=0){c.dead=false;m.g.visible=true;m.g.scale.set(1,1,1);c.pos.copy(c.home);c.state=c.type==='wasp'?'hover':'walk';c.body.vel.set(0,0,0)}
      continue;
    }
    if(c.captured){followPlayer(c,dt);continue}
    if(c.stun>0)c.stun-=dt;
    const toP=new V(P.pos.x-c.pos.x,0,P.pos.z-c.pos.z),dist=toP.length(),onLand=S.zone==='world'&&!P.swim;
    // Burbu hits: the player takes over the creature
    if(c.stun<=0&&(B.state==='out'||B.state==='hover')&&B.pos.distanceTo(c.pos.clone().add(new V(0,.5,0)))<1.1){
      if(c.type==='wasp'){c.body.pos.copy(c.pos);c.body.pos.y-=.5}   // body.pos is at the feet, c.pos at the centre
      c.body.vel.set(0,0,0);capture(c);continue;
    }
    if(c.type==='wasp'){
      c.t-=dt;c.cd-=dt;let face: number|null=null;
      if(c.state==='hover'){
        const tgt=c.home.clone().add(new V(Math.cos(S.time*.8+c.ph)*3,Math.sin(S.time*2+c.ph)*.3,Math.sin(S.time*.8+c.ph)*3));
        face=Math.atan2(tgt.x-c.pos.x,tgt.z-c.pos.z);c.pos.lerp(tgt,Math.min(1,dt*2));
        if(onLand&&c.cd<=0&&c.home.distanceTo(P.pos)<10){c.state='aim';c.t=.6;hint('wasp','¡Una avispa! Salta sobre ella, o lánzale a Burbu para montarla.');sfx(220,.6,'sawtooth',.03,1.3)}
      }else if(c.state==='aim'){
        face=Math.atan2(toP.x,toP.z);c.pos.y+=Math.sin(S.time*40)*.01;
        if(c.t<=0){c.state='dive';c.t=1.1;c.vel.copy(P.pos).add(new V(0,.6,0)).sub(c.pos).normalize().multiplyScalar(13)}
      }else if(c.state==='dive'){
        c.pos.addScaledVector(c.vel,dt);face=Math.atan2(c.vel.x,c.vel.z);
        const g0=S.zone==='world'?terrainH(c.pos.x,c.pos.z)+.4:-99;
        if(c.pos.y<g0||c.t<=0){c.pos.y=Math.max(c.pos.y,g0);c.state='climb'}
      }else{ // climb back home
        const d=c.home.clone().sub(c.pos),l=d.length();face=Math.atan2(d.x,d.z);
        if(l<.5){c.state='hover';c.cd=2.2}else c.pos.addScaledVector(d.normalize(),Math.min(l,5*dt));
      }
      m.g.position.copy(c.pos);if(face!==null)m.g.rotation.y=lerpAng(m.g.rotation.y,face,Math.min(1,dt*10));
      m.g.rotation.x=c.state==='dive'?.5:0;
      c.m.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*Math.sin(S.time*55+i)*.7);
      // contact
      const d3=c.pos.distanceTo(P.pos.clone().add(new V(0,.6,0)));
      if(d3<1&&S.zone==='world'&&c.stun<=0){
        if(P.capture&&P.capture.type==='porc'){critterKill(c);continue}   // spiky: touching it is enough
        if(P.vel.y<0&&P.pos.y>c.pos.y-.2&&!P.capture){critterKill(c);P.vel.y=13;P.pound=null;continue}
        hurt(c.pos,.5);if(c.state==='dive')c.state='climb';
      }
      continue;
    }
    // porcupine
    const b=c.body;c.t-=dt;let sp=0;
    if(c.state==='walk'){
      sp=1.2;if(Math.random()<dt*.4)c.dir+=(Math.random()-.5)*2;
      if(b.pos.distanceTo(c.home)>5)c.dir=Math.atan2(c.home.x-b.pos.x,c.home.z-b.pos.z);
      if(onLand&&dist<6&&Math.abs(P.pos.y-b.pos.y)<2){c.state='curl';c.t=.45;c.dir=Math.atan2(toP.x,toP.z);sfx(140,.3,'triangle',.05,2)}
    }else if(c.state==='curl'){if(c.t<=0){c.state='roll';c.t=1.6;hint('porc','¡Cuidado con las púas! Espera a que se maree y salta encima, o lánzale a Burbu para rodar con él.')}}
    else if(c.state==='roll'){sp=8.5;if(c.t<=0){c.state='dizzy';c.t=2.2}}
    else if(c.state==='dizzy'||c.state==='stun'){if(c.t<=0)c.state='walk'}
    const ax=b.pos.x+Math.sin(c.dir)*1,az=b.pos.z+Math.cos(c.dir)*1;
    if(b.onGround&&!groundBelow(ax,az,b.pos.y)){c.dir+=Math.PI;if(c.state==='roll'){c.state='dizzy';c.t=2.2}sp=0}
    b.vel.x=Math.sin(c.dir)*sp;b.vel.z=Math.cos(c.dir)*sp;b.vel.y=Math.max(-40,b.vel.y-G*dt);
    moveBody(b,dt);
    if(b.hitWall){c.dir+=Math.PI*(.6+Math.random()*.8);if(c.state==='roll'){c.state='dizzy';c.t=2.2;S.shake=.15}}
    if(b.pos.y<WATER_Y-.4){b.pos.copy(c.home);b.vel.set(0,0,0)}
    // animate: curled into a spinning ball while rolling, belly-up when stunned
    const curled=c.state==='curl'||c.state==='roll';
    c.m.ball.scale.lerp(curled?new V(.85,.95,.8):new V(1,1,1),Math.min(1,dt*12));
    if(c.state==='roll')c.m.ball.rotation.x+=dt*sp*2;else c.m.ball.rotation.x+=((c.state==='stun'?Math.PI:0)-c.m.ball.rotation.x)*Math.min(1,dt*8);
    c.m.ball.rotation.z=c.state==='dizzy'?Math.sin(S.time*9)*.25:0;
    c.m.feet.forEach((f,i)=>{f.visible=!curled;f.position.y=.1+Math.abs(Math.sin(S.time*8+i*1.6))*.05*(sp>0?1:0)});
    m.g.position.copy(b.pos);m.g.rotation.y=lerpAng(m.g.rotation.y,c.dir,Math.min(1,dt*8));
    // contact
    const dx=P.pos.x-b.pos.x,dz=P.pos.z-b.pos.z,hd=Math.hypot(dx,dz);
    if(S.zone==='world'&&hd<b.r+P.r&&P.pos.y<b.pos.y+b.h+.1&&P.pos.y+P.h>b.pos.y){
      const onTop=P.vel.y<-1&&P.pos.y>b.pos.y+b.h*.45,soft=c.state==='dizzy'||c.state==='stun';
      if(P.capture&&(P.capture.type==='beetle'||P.capture.type==='porc')){critterKill(c);continue}
      if(onTop&&soft&&!P.capture){critterKill(c);P.vel.y=13;P.pound=null;continue}
      if(!soft){hurt(b.pos,.5);if(onTop)P.vel.y=12;continue}
      const push=(b.r+P.r-hd)/(hd||1);P.pos.x+=dx*push;P.pos.z+=dz*push;
    }
  }
}
