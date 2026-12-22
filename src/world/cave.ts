import * as THREE from 'three';
import { S } from '../core/state';
import { V } from '../core/util';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { scatter } from '../render/scatter';
import { sfx } from '../audio/sfx';
import { box, mover } from '../core/physics';
import { P } from '../entities/player';
import { B } from '../entities/companion';
import { hint, toast } from '../ui/toast';
import { hud } from '../ui/hud';
import { burst, hurt } from '../entities/actions';
import { showTube, tube, tubeArena, tubeWorld } from './tubes';
import { animateLava, lavaMat, obsidianMat } from './lair';
import { late } from '../core/late';

/* ---------- the Fire Cavern: antechamber between the pyramid tube and the boss ---------- */
// A rock corridor (z -158 .. -203) over lava: solid ground, a jump, a pillared hall, a moving
// platform, then the tube down to the King. Bats swoop from the ceiling; stone heads in the
// walls spit fireballs that home in on Axo (slower than Axo, so they can be outrun).
export interface Bat{g:THREE.Group;wings:THREE.Group[];home:THREE.Vector3;pos:THREE.Vector3;vel:THREE.Vector3;state:string;t:number;ph:number;dead:boolean;respawn:number}
export interface Fireball{g:THREE.Group;pos:THREE.Vector3;vel:THREE.Vector3;life:number}
export interface FireVent{pos:THREE.Vector3;dir:THREE.Vector3;t:number}
export interface Cave{W:number;Z0:number;Z1:number;CEIL:number;start:THREE.Vector3;mid:THREE.Vector3;check:THREE.Vector3;color:THREE.Color;
  bats:Bat[];vents:FireVent[];balls:Fireball[];torches:{fo:THREE.Mesh;fi:THREE.Mesh;ph:number}[];lava?:THREE.Mesh}
export const CAVE: Cave={W:16,Z0:-158,Z1:-210,CEIL:14,start:new V(0,0,-161),mid:new V(0,0,-197),check:null!,color:new THREE.Color(0x1c1226),
  bats:[],vents:[],balls:[],torches:[]};
CAVE.check=CAVE.start;
tubeWorld.to='cave';tubeArena.to='world';
export const caveTube=tube(0,0,-205);caveTube.to='boss';showTube(caveTube,true);
{
  const rock=M(0x4a3f4f),rockT=M(0x5d5163),wall=M(0x3a3040,{roughness:1});
  // floor sections (top at y = 0) and the moving platform between them
  // obsidian floors (face order: +x,-x,+y,-y,+z,-z; one tile per 2 units)
  for(const[z1,z2]of[[-172,-158],[-188,-175],[-210,-194]]){const d=z2-z1,s=box(0,-3,(z1+z2)/2,32,3,d,0x4a3f4f,0x5d5163),ex=obsidianMat(d/2,1.5),ez=obsidianMat(16,1.5),top=obsidianMat(16,d/2);s.mesh.material=[ex,ex,top,top,ez,ez]}
  mover(box(0,-.5,-191,5,.5,5,0x6a5a52,0x8a7a6a),'x',8,.75);
  for(const x of[-12.5,12.5]){const s=box(x,-3,-191,2.2,3,2.2,0x5d5163,0x6d6173),side=obsidianMat(1.1,1.5),top=obsidianMat(1.1,1.1);s.mesh.material=[side,side,top,top,side,side]}   // stepping stones by the walls
  // pillars in the middle hall: cover from fireballs
  for(const[x,z]of[[-6,-179],[6,-179],[-6,-185],[6,-185]]){const s=box(x,0,z,1.6,7,1.6,0x5d5163,0x6d6173),side=obsidianMat(.8,3.5),top=obsidianMat(.8,.8);s.mesh.material=[side,side,top,top,side,side]}
  // side and end walls (solid), ceiling (visual only so it doesn't shade the whole cave)
  // obsidian walls: one 16px tile per 2 units on every face (face order: +x,-x,+y,-y,+z,-z)
  for(const x of[-16.6,16.6]){const s=box(x,-3,-184,1.2,19,53.2,0x3a3040,0x3a3040),big=obsidianMat(26.6,9.5),thin=obsidianMat(.6,9.5),top=obsidianMat(.6,26.6);s.mesh.material=[big,big,top,top,thin,thin]}
  for(const z of[-157.4,-210.6]){const s=box(0,-3,z,34.4,19,1.2,0x3a3040,0x3a3040),big=obsidianMat(17.2,9.5),thin=obsidianMat(.6,9.5),top=obsidianMat(17.2,.6);s.mesh.material=[thin,thin,top,top,big,big]}
  const cBig=obsidianMat(17.2,26.6),cEdge=obsidianMat(17.2,.5);
  const ceil=mesh(new THREE.BoxGeometry(34.4,1,53.2),[cEdge,cEdge,cBig,cBig,cEdge,cEdge],0,14.5,-184,false);scene.add(ceil);
  // lava pool and its glow
  const lava=mesh(new THREE.PlaneGeometry(32,52),lavaMat(16,26),0,-2.4,-184,false);lava.rotation.x=-Math.PI/2;scene.add(lava);CAVE.lava=lava;
  for(const z of[-173.5,-191]){const l=new THREE.PointLight(0xff7a3d,1.3,30);l.position.set(0,2,z);scene.add(l)}
  let seed=77;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // stalactites hanging from the ceiling, stalagmites along the walls
  const stal: number[][]=[];for(let i=0;i<80;i++)stal.push([(r()-.5)*31,14,-159-r()*50,.8+r()*1.3,r()*6]);
  const stalGeo=new THREE.ConeGeometry(.35,2.2,6);stalGeo.rotateX(Math.PI);          // point down
  const spikeMat=obsidianMat(2,2).map;
  scatter(stalGeo,stal.map(([x,y,z,s,ry])=>[x,y-1.1*s,z,s,ry]),[0xffffff,0xe6dcff,0xd8d0e8],{flatShading:true,map:spikeMat,roughness:.35,metalness:.25});
  const mites: number[][]=[];for(let i=0;i<34;i++){const side=r()<.5?-1:1;mites.push([side*(14+r()*1.6),0,-159-r()*50,.6+r()*1.1,r()*6])}
  scatter(new THREE.ConeGeometry(.4,1.8,6),mites.map(([x,y,z,s,ry])=>[x,y+.9*s,z,s,ry]),[0xffffff,0xe6dcff],{flatShading:true,map:spikeMat,roughness:.35,metalness:.25});
  // glowing jade crystal clusters on the walls
  const crys: number[][]=[];for(let i=0;i<28;i++){const side=i%2?-1:1;crys.push([side*15.9,1+r()*9,-160-r()*49,.5+r()*.7,r()*6,1.8])}
  scatter(new THREE.OctahedronGeometry(.4,0),crys,[0x1fc79c,0x5fffd0,0x18a37f],{emissive:0x0b6a50,emissiveIntensity:.9,roughness:.2});
  // wall torches
  const flO=new THREE.MeshBasicMaterial({color:0xff7a1f,transparent:true,opacity:.9}),flI=new THREE.MeshBasicMaterial({color:0xffe14a});
  for(const[x,z]of[[-15.9,-164],[15.9,-168],[-15.9,-180],[15.9,-182],[-15.9,-196],[15.9,-200],[-15.9,-207]]){
    const g=new THREE.Group();g.position.set(x,3,z);scene.add(g);
    g.add(mesh(new THREE.CylinderGeometry(.08,.1,.8,6),M(0x6b4524),0,0,0,false));
    const fo=mesh(new THREE.ConeGeometry(.22,.6,8),flO,0,.65,0,false),fi=mesh(new THREE.ConeGeometry(.12,.4,8),flI,0,.55,0,false);g.add(fo,fi);
    CAVE.torches.push({fo,fi,ph:r()*6});
  }
  // stone heads in the walls that spit fireballs
  for(const[x,z]of[[-16,-178],[16,-189],[-16,-201]]){
    const side=Math.sign(-x),g=new THREE.Group();g.position.set(x,1.6,z);g.rotation.y=side>0?Math.PI/2:-Math.PI/2;scene.add(g);
    g.add(mesh(new THREE.BoxGeometry(1.4,1.3,.7),M(0x6a5f73),0,0,0));
    g.add(mesh(new THREE.BoxGeometry(.9,.35,.3),new THREE.MeshBasicMaterial({color:0xff7a1f}),0,-.25,.3,false));  // glowing mouth
    for(const s of[-1,1])g.add(mesh(new THREE.BoxGeometry(.25,.18,.1),new THREE.MeshBasicMaterial({color:0xffc83d}),s*.3,.25,.36,false));
    CAVE.vents.push({pos:new V(x+side*.9,1.4,z),dir:new V(side,0,0),t:1+r()*2});
  }
  // bats hanging from the ceiling
  for(const[x,z]of[[-8,-166],[8,-172],[0,-180],[-9,-187],[9,-196],[0,-203]]){
    const g=new THREE.Group(),fur=M(0x3b2a4a,{flatShading:false}),wing=new THREE.MeshStandardMaterial({color:0x2a1f36,side:THREE.DoubleSide,roughness:.8});
    g.add(mesh(new THREE.SphereGeometry(.28,12,10),fur,0,0,0));
    for(const s of[-1,1]){
      g.add(mesh(new THREE.ConeGeometry(.08,.22,5),fur,s*.13,.3,.05,false));
      g.add(mesh(new THREE.SphereGeometry(.05,8,6),new THREE.MeshBasicMaterial({color:0xff3b3b}),s*.1,.07,.25,false));
    }
    const fang=mesh(new THREE.ConeGeometry(.025,.08,4),M(0xffffff),0,-.1,.26,false);fang.rotation.x=Math.PI;g.add(fang);
    const wings: THREE.Group[]=[];
    for(const s of[-1,1]){
      const p=new THREE.Group();p.position.set(s*.2,.05,0);g.add(p);
      const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(s*.9,.25);sh.lineTo(s*.75,-.05);sh.lineTo(s*.55,.05);sh.lineTo(s*.4,-.15);sh.lineTo(s*.2,-.05);sh.lineTo(0,-.2);
      const w=mesh(new THREE.ShapeGeometry(sh),wing,0,0,0,false);w.rotation.x=-Math.PI/2;p.add(w);wings.push(p);
    }
    const home=new V(x,CAVE.CEIL-.6,z);g.position.copy(home);scene.add(g);
    CAVE.bats.push({g,wings,home,pos:home.clone(),vel:new V(),state:'hang',t:0,ph:r()*6,dead:false,respawn:0});
  }
}
export function caveRespawnPoint(){return CAVE.check}
late.caveRespawnPoint=caveRespawnPoint;
export function updateCave(dt){
  for(const f of CAVE.torches){const k=1+.2*Math.sin(S.time*14+f.ph);f.fo.scale.set(1/k,k,1/k);f.fi.scale.y=.8+.35*Math.sin(S.time*19+f.ph)}
  animateLava(dt);
  if(S.zone!=='cave')return;
  if(P.pos.z<CAVE.mid.z+2&&CAVE.check!==CAVE.mid){CAVE.check=CAVE.mid;toast('¡Punto seguro!',false,1.2)}
  const up=new V(0,1,0),target=P.pos.clone().add(new V(0,.7,0));
  // bats
  for(const b of CAVE.bats){
    if(b.dead){b.respawn-=dt;if(b.respawn<=0){b.dead=false;b.g.visible=true;b.g.scale.set(1,1,1);b.pos.copy(b.home);b.state='hang'}else continue}
    const d=b.pos.distanceTo(target);b.t-=dt;
    if(b.state==='hang'){if(Math.hypot(b.pos.x-P.pos.x,b.pos.z-P.pos.z)<9){b.state='fly';sfx(1400,.12,'square',.03,1.5);hint('bat','¡Murciélagos! Salta sobre ellos o lánzales a Burbu.')}}
    else if(b.state==='fly'){
      const orbit=target.clone().add(new V(Math.cos(S.time*2+b.ph)*2.2,1.4+Math.sin(S.time*3+b.ph)*.5,Math.sin(S.time*2+b.ph)*2.2));
      b.vel.lerp(orbit.sub(b.pos).normalize().multiplyScalar(5),Math.min(1,dt*3));
      if(d<3.5&&Math.random()<dt*.7){b.state='swoop';b.t=.7;b.vel.copy(target).sub(b.pos).normalize().multiplyScalar(10);sfx(1100,.1,'square',.03,.6)}
    }else if(b.state==='swoop'){if(b.t<=0){b.state='retreat';b.t=1}}
    else{b.vel.lerp(new V(0,4,0),Math.min(1,dt*3));if(b.t<=0)b.state='fly'}
    if(b.state!=='hang'){b.pos.addScaledVector(b.vel,dt);b.pos.y=Math.max(.6,Math.min(CAVE.CEIL-.6,b.pos.y));b.pos.x=Math.max(-15.5,Math.min(15.5,b.pos.x))}
    b.g.position.copy(b.pos);
    if(b.state==='hang'){b.g.rotation.set(Math.PI,0,0);b.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*1.2)}
    else{b.g.rotation.set(0,Math.atan2(b.vel.x,b.vel.z),0);b.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*Math.sin(S.time*26+b.ph)*.9)}
    // Burbu or a stomp defeats a bat; otherwise it bites for half a heart
    if((B.state==='out'||B.state==='hover')&&B.pos.distanceTo(b.pos)<1){B.state='back';b.dead=true}
    else if(b.state!=='hang'&&d<.95){
      if(P.vel.y<0&&P.pos.y+.6>b.pos.y&&!P.capture){b.dead=true;P.vel.y=13;P.pound=null}
      else{hurt(b.pos,.5);b.state='retreat';b.t=1}
    }
    if(b.dead){b.respawn=12;b.g.visible=false;burst(b.pos,0x3b2a4a,6,4);sfx(900,.12,'square',.05,.3);P.scales++;hud()}
  }
  // fireball vents fire while Axo is nearby
  for(const v of CAVE.vents){
    v.t-=dt;
    if(v.t<=0){v.t=3.2+Math.random()*1.5;
      if(v.pos.distanceTo(P.pos)<16&&CAVE.balls.length<6){
        const g=new THREE.Group();
        g.add(mesh(new THREE.SphereGeometry(.22,12,10),new THREE.MeshBasicMaterial({color:0xffe14a}),0,0,0,false));
        g.add(mesh(new THREE.SphereGeometry(.4,12,10),new THREE.MeshBasicMaterial({color:0xff6a1f,transparent:true,opacity:.6,depthWrite:false}),0,0,0,false));
        g.position.copy(v.pos);scene.add(g);
        CAVE.balls.push({g,pos:v.pos.clone(),vel:v.dir.clone().multiplyScalar(5),life:6.5});
        sfx(180,.3,'sawtooth',.05,2.2);hint('fire','¡Bolas de fuego! Te persiguen, pero eres más rápido. Burbu puede apagarlas.');
      }
    }
  }
  // homing fireballs: steer towards Axo, capped below Axo's speed; fizzle out after a while
  for(let i=CAVE.balls.length-1;i>=0;i--){
    const f=CAVE.balls[i];f.life-=dt;
    const want=target.clone().sub(f.pos).normalize().multiplyScalar(4.6);
    f.vel.lerp(want,Math.min(1,dt*1.6));f.pos.addScaledVector(f.vel,dt);f.pos.y=Math.max(.5,f.pos.y);
    f.g.position.copy(f.pos);const k=1+.15*Math.sin(S.time*30+i);f.g.scale.setScalar(k);f.g.rotation.y+=dt*6;
    if(Math.random()<dt*6)burst(f.pos,0xff7a1f,1,1.5);
    let gone=f.life<=0;
    if(!gone&&(B.state==='out'||B.state==='hover')&&B.pos.distanceTo(f.pos)<1.1){gone=true;B.state='back';burst(f.pos,0xf2fbff,8,3);sfx(800,.2,'sine',.05,.3);toast('¡Apagada!',false,.8)}
    if(!gone&&f.pos.distanceTo(target)<.85){gone=true;hurt(f.pos,1);burst(f.pos,0xff7a1f,10,6)}
    if(gone){if(f.life<=0)burst(f.pos,0x888888,4,2);scene.remove(f.g);CAVE.balls.splice(i,1)}
  }
}
export function clearCave(){for(const f of CAVE.balls)scene.remove(f.g);CAVE.balls.length=0;for(const b of CAVE.bats)if(!b.dead){b.state='hang';b.pos.copy(b.home)}}
late.clearCave=clearCave;
