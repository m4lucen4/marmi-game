import * as THREE from 'three';
import { S } from '../core/state';
import { V, lerpAng } from '../core/util';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { sfx } from '../audio/sfx';
import { terrainH } from '../world/terrain';
import { P } from './player';
import { B } from './companion';
import { hint } from '../ui/toast';
import { capture, hurt, kill } from './actions';
import { makeCrown } from './characters';
import { biteCritters } from './critters';
import { waveH } from '../world/water';
import { WORLD_X } from '../world/layout';
import { enemies } from '../core/state';
import type { Croc } from '../core/types';

// They only go after Axo while it swims near the surface: diving deep or a stunning bubble keeps you safe.
function makeCroc(){
  const g=new THREE.Group(),skin=M(0x4a6431,{roughness:.75}),dark=M(0x2f4220),belly=M(0xbdb47c),white=M(0xfffbe8),eyeM=M(0xf2d03b,{emissive:0x5a4a00});
  const body=mesh(new THREE.SphereGeometry(1,20,12),skin,0,0,0);body.scale.set(.75,.38,1.6);g.add(body);
  const bel=mesh(new THREE.SphereGeometry(1,16,10),belly,0,-.12,0,false);bel.scale.set(.68,.28,1.45);g.add(bel);
  for(let i=0;i<7;i++)for(const s of[-1,0,1])g.add(mesh(new THREE.ConeGeometry(.08,.18,4),dark,s*.22,.34-Math.abs(s)*.05,-1.1+i*.33,false));
  const head=new THREE.Group();head.position.set(0,.05,1.45);g.add(head);
  head.add(mesh(new THREE.BoxGeometry(.75,.35,.7),skin,0,.05,.2));
  head.add(mesh(new THREE.BoxGeometry(.5,.22,1.2),skin,0,0,1.05));
  for(const s of[-1,1]){
    head.add(mesh(new THREE.SphereGeometry(.13,10,8),skin,s*.22,.27,.25,false));
    head.add(mesh(new THREE.SphereGeometry(.085,10,8),eyeM,s*.25,.32,.32,false));
    head.add(mesh(new THREE.BoxGeometry(.02,.1,.02),M(0x111111),s*.26,.33,.4,false));
    head.add(mesh(new THREE.SphereGeometry(.05,6,4),dark,s*.08,.13,1.6,false));
    for(let i=0;i<6;i++){const t=mesh(new THREE.ConeGeometry(.035,.12,4),white,s*.22,-.13,.6+i*.17,false);t.rotation.x=Math.PI;head.add(t)}
  }
  const jaw=new THREE.Group();jaw.position.set(0,-.12,0);head.add(jaw);
  jaw.add(mesh(new THREE.BoxGeometry(.48,.14,1.55),skin,0,-.05,.85));
  jaw.add(mesh(new THREE.BoxGeometry(.4,.04,1.4),M(0xc9566b),0,.03,.85,false));      // inside of the mouth
  for(let i=0;i<6;i++)for(const s of[-1,1])jaw.add(mesh(new THREE.ConeGeometry(.035,.12,4),white,s*.2,.06,.45+i*.18,false));
  const tail: THREE.Group[]=[];let par=g;
  for(let i=0;i<5;i++){
    const seg=new THREE.Group();seg.position.z=i?-.55:-1.45;par.add(seg);
    seg.add(mesh(new THREE.BoxGeometry(.55*(1-i/5)+.08,.3*(1-i/6),.6),skin,0,0,-.3));
    seg.add(mesh(new THREE.ConeGeometry(.06,.18,4),dark,0,.22*(1-i/6),-.3,false));
    tail.push(seg);par=seg;
  }
  const legs: THREE.Group[]=[];
  [[.62,.9],[-.62,.9],[.62,-.8],[-.62,-.8]].forEach(([x,z])=>{const p=new THREE.Group();p.position.set(x,-.15,z);p.add(mesh(new THREE.BoxGeometry(.5,.14,.22),skin,Math.sign(x)*.25,0,0));g.add(p);legs.push(p)});
  const crown=makeCrown(1.2);g.add(crown);
  g.scale.setScalar(.85);scene.add(g);
  return{g,head,jaw,tail,legs,crown};
}
const crocs=[[-48,-30],[-62,12],[32,44],[74,-28]].map(([x,z],i): Croc=>{
  const m=makeCroc(),c: Croc={type:'croc',m,crown:m.crown,body:{pos:new V(x,WATER_Y,z),vel:new V(),r:.8,h:.6},captured:false,stun:0,hx:x,hz:z,dir:i*1.7,state:'patrol',t:0,cd:0,ph:i*2.1};
  // released: dazed right where Axo got off, then back to patrolling
  c.onRelease=()=>{c.state='stun';c.t=c.stun;c.m.head.position.z=1.45;c.m.jaw.rotation.x=0};
  m.g.position.set(x,WATER_Y-.28,z);m.g.rotation.y=c.dir;return c;
});
/** True where a captured crocodile floats on the surface (deep enough water) instead of walking on the ground. */
export const crocAfloat=(x: number,z: number)=>S.zone==='world'&&terrainH(x,z)<WATER_Y+waveH(x,z)-.6;
const BITE_RANGE=2.5;   // how far in front of the bite a creature is still caught
/** The player is riding this crocodile: the mesh follows, the jaw snaps during a bite, and the bite itself lands here. */
function rideCroc(c: Croc){
  const g=c.m.g,spd=Math.hypot(P.vel.x,P.vel.z),afloat=crocAfloat(P.pos.x,P.pos.z);
  c.body.pos.copy(P.pos);c.dir=P.yaw;
  g.position.set(P.pos.x,P.pos.y+(afloat?0:.3),P.pos.z);g.rotation.y=P.yaw;
  g.rotation.z=Math.sin(S.time*1.3)*.04;g.rotation.x=Math.sin(S.time*1.1)*.03;
  const biting=P.lunge>0,sw=spd>.5?4:1.4;
  // jaw opens wide, then snaps shut; the head thrusts forward with the lunge
  c.m.jaw.rotation.x=biting?(P.lunge>.12?.7:0):.1;
  c.m.head.position.z=1.45+(biting?.35:0);c.m.head.rotation.y=0;
  c.m.tail.forEach((sg,i)=>sg.rotation.y=Math.sin(S.time*sw-i*.7)*(.12+i*.05));
  c.m.legs.forEach((l,i)=>l.rotation.y=Math.sin(S.time*sw+i*1.6)*.35*(spd>.5?1:.2));
  if(!biting)return;
  const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),inFront=(x: number,z: number,y: number,reach: number)=>{
    const dx=x-P.pos.x,dz=z-P.pos.z,d=Math.hypot(dx,dz);
    return d<BITE_RANGE+reach&&dx*fx+dz*fz>-.3*d&&Math.abs(y-P.pos.y)<2;
  };
  for(const e of enemies)if(e.alive&&!e.captured&&inFront(e.body.pos.x,e.body.pos.z,e.body.pos.y,e.body.r))kill(e);
  biteCritters((x,z,y)=>inFront(x,z,y,.5));
  for(const o of crocs){
    if(o===c||o.captured||o.stun>0)continue;
    if(inFront(o.body.pos.x,o.body.pos.z,P.pos.y,1)){o.state='stun';o.t=3;sfx(160,.15,'square',.06,1.6)}
  }
}
export function updateCrocs(dt){
  const ax=P.pos.x,az=P.pos.z;
  for(const c of crocs){
    const cp=c.body.pos;
    if(c.captured){rideCroc(c);continue}
    if(c.stun>0)c.stun-=dt;
    const surf=WATER_Y+waveH(cp.x,cp.z),dx=ax-cp.x,dz=az-cp.z,d=Math.hypot(dx,dz);
    const reachable=S.zone==='world'&&P.swim&&surf-.75-P.pos.y<2.2;   // deep divers are safe
    c.t-=dt;c.cd-=dt;
    let sp=1.6,target: number|null=null,turn=1.2;
    if(c.state==='stun'){sp=0;if(c.t<=0)c.state='patrol'}
    else if(c.state==='bite'){sp=7;if(c.t<=0){c.state='retreat';c.t=1.6}}
    else if(c.state==='retreat'){sp=3;target=Math.atan2(-dx,-dz);if(c.t<=0)c.state='patrol'}
    else if(reachable&&d<11){
      if(c.state!=='chase')hint('croc','¡Un cocodrilo! Bucea hondo para esquivarlo o lánzale a Burbu para montarlo.');
      c.state='chase';target=Math.atan2(dx,dz);sp=4.6;turn=2.6;
      if(d<3.2&&c.cd<=0){c.state='bite';c.t=.35;c.cd=2.4;sfx(90,.18,'sawtooth',.09,.5)}
    }else{
      c.state='patrol';
      target=Math.hypot(cp.x-c.hx,cp.z-c.hz)>9?Math.atan2(c.hx-cp.x,c.hz-cp.z):c.dir+Math.sin(S.time*.3+c.ph)*.5;
    }
    if(target!==null)c.dir=lerpAng(c.dir,target,Math.min(1,dt*turn));
    // swim, but never into shallow water or off the map
    const fx=Math.sin(c.dir),fz=Math.cos(c.dir),nx=cp.x+fx*sp*dt,nz=cp.z+fz*sp*dt;
    if(terrainH(nx+fx*3,nz+fz*3)>-2.2||Math.abs(nx)>WORLD_X-4||Math.abs(nz)>82)c.dir+=dt*2.5;
    else{cp.x=nx;cp.z=nz}
    // the bite connects while lunging
    if(c.state==='bite'&&reachable&&d<2.4&&Math.abs(P.pos.y-(surf-.6))<1.4)hurt(new V(cp.x,P.pos.y,cp.z),1);
    // landing on its back: bounce off and leave it dazed
    const fwd=dx*fx+dz*fz,side=dx*fz-dz*fx;
    if(!P.swim&&P.vel.y<0&&Math.abs(side)<.9&&fwd>-3&&fwd<2.6&&P.pos.y>surf-.3&&P.pos.y<surf+.9){
      P.vel.y=14;P.pound=null;c.state='stun';c.t=1.6;sfx(160,.15,'square',.06,1.6);
    }
    // Burbu bonks it on the head: the player takes over the crocodile
    if(c.stun<=0&&(B.state==='out'||B.state==='hover')&&Math.hypot(B.pos.x-cp.x,B.pos.z-cp.z)<2.2&&B.pos.y<surf+1.4){
      cp.y=surf-.28;c.body.vel.set(0,0,0);capture(c);continue;
    }
    // animate
    const g=c.m.g;g.position.set(cp.x,surf-.28+(c.state==='chase'?.06:0),cp.z);g.rotation.y=c.dir;
    g.rotation.z=c.state==='stun'?Math.sin(S.time*9)*.18:Math.sin(S.time*1.3+c.ph)*.04;
    g.rotation.x=Math.sin(S.time*1.1+c.ph)*.03;
    c.m.jaw.rotation.x=c.state==='bite'?.65:c.state==='chase'?.12+.08*Math.sin(S.time*6):Math.max(0,Math.sin(S.time*.4+c.ph)-.92)*4;
    c.m.head.rotation.y=c.state==='stun'?Math.sin(S.time*7)*.25:0;
    const sw=sp>0?4:1.4;c.m.tail.forEach((s,i)=>s.rotation.y=Math.sin(S.time*sw-i*.7+c.ph)*(.12+i*.05));
    c.m.legs.forEach((l,i)=>l.rotation.y=Math.sin(S.time*sw+i*1.6)*.35*(sp>0?1:.2));
  }
}
