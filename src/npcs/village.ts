import * as THREE from 'three';
import { S, suns } from '../core/state';
import { V, lerpAng } from '../core/util';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { scatter } from '../render/scatter';
import { jingle, sfx } from '../audio/sfx';
import { ISLANDS, gy, pathDist, tOf } from '../world/terrain';
import { box } from '../core/physics';
import { makeAxo, makeSun } from '../entities/characters';
import { P } from '../entities/player';
import { toast } from '../ui/toast';
import { burst } from '../entities/actions';
import { dock, shoreAlong } from '../world/docks';
import { tree } from '../world/trees';
import { LAB_XZ, SOUTH_OFFSET } from '../world/layout';

const DZ=SOUTH_OFFSET.z;   // the whole village block sits this far south of its old position

/* ---------- Axolotl Village and the sun lab ---------- */
// South of Fisherman's Isle, across a long wooden bridge. The island is shaped like an axolotl:
// a paved plaza with an axolotl fountain sits in the middle of its body, huts ring the plaza and
// line the street out to the tail, and in the head a lab turns jade-sun energy into baby axolotls.
type AxoRig=ReturnType<typeof makeAxo>;
type Mesh<M extends THREE.Material>=THREE.Mesh<THREE.BufferGeometry,M>;
interface Villager{a:AxoRig;pos:THREE.Vector3;target:number[]|null;wait:number;speed:number;baby:boolean;anim:number}
interface Village{people:Villager[];born:number;talkCool:number;talkIdx:number;flags:THREE.Mesh[];drops:{d:THREE.Mesh;ph:number}[];
  water:Mesh<THREE.MeshStandardMaterial>;statue:AxoRig}   // water and statue are built in the plaza block below
export const VILLAGE={people:[] as Villager[],born:0,talkCool:0,talkIdx:0,flags:[] as THREE.Mesh[],drops:[] as Village['drops']} as Village;
const PLAZA={x:0,z:-97+DZ,r:6} as {x:number;z:number;r:number;y:number};
const DOC_LINES=[
  'Doctora Ajolote: ¡Bienvenido a la Aldea Ajolote, Axo!',
  'Doctora Ajolote: Mi laboratorio convierte la energía de los Soles de Jade en nuevos ajolotes.',
  'Doctora Ajolote: Párate en la placa de jade cuando traigas soles. ¡No los pierdes, solo usamos su energía!'
];
const HUTS: number[][]=[];
{
  // long bridge from the start island's south shore to the village
  const sN=shoreAlong(0,-55+DZ,'z',-1),vN=shoreAlong(0,-97+DZ,'z',1);
  dock(vN-1.5,sN+1.5,true,0);
  // signs
  const sign=(sx,sz,l1,l2,ry)=>{
    const sy=gy(sx,sz);scene.add(mesh(new THREE.CylinderGeometry(.07,.08,1.6,6),M(0x6b4524),sx,sy+.8,sz));
    const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d')!;
    g.fillStyle='#b98a52';g.fillRect(0,0,256,128);g.strokeStyle='#6b4524';g.lineWidth=8;g.strokeRect(4,4,248,120);
    g.fillStyle='#3b2a1a';g.textAlign='center';g.font='bold 30px sans-serif';g.fillText(l1,128,52);g.font='bold 26px sans-serif';g.fillText(l2,128,96);
    const wood=M(0x8a5f33),face=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c)});
    const board=mesh(new THREE.BoxGeometry(1.5,.75,.08),[wood,wood,wood,wood,face,wood],sx,sy+1.55,sz);board.rotation.y=ry;scene.add(board);
  };
  sign(2,sN+2.5,'Aldea Ajolote','Puente ↓',0);
  sign(2.4,vN-3,'Plaza ↓','Laboratorio →',0);

  /* -- the plaza: paved disc, mosaic rings, fountain with an axolotl statue, benches, lamps -- */
  const py=gy(PLAZA.x,PLAZA.z);PLAZA.y=py;
  const tileTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!;
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){const l=70+Math.random()*12;g.fillStyle=`hsl(32,${22+Math.random()*10}%,${l}%)`;g.fillRect(i*16,j*16,16,16)}
    g.strokeStyle='rgba(90,70,50,.55)';g.lineWidth=1.5;for(let k=0;k<=64;k+=16){g.beginPath();g.moveTo(k,0);g.lineTo(k,64);g.moveTo(0,k);g.lineTo(64,k);g.stroke()}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);return t})();
  const pave=mesh(new THREE.CircleGeometry(PLAZA.r,48),new THREE.MeshStandardMaterial({map:tileTex,roughness:.9}),PLAZA.x,py+.03,PLAZA.z,false);
  pave.rotation.x=-Math.PI/2;pave.receiveShadow=true;scene.add(pave);
  for(const[r1,r2,c,dy]of[[PLAZA.r,PLAZA.r+.5,0x8a6a4a,.04],[3.3,3.75,0xc0623a,.05],[4.6,4.8,0x1fc79c,.05]]){
    const ring=mesh(new THREE.RingGeometry(r1,r2,48),M(c,{side:THREE.DoubleSide}),PLAZA.x,py+dy,PLAZA.z,false);ring.rotation.x=-Math.PI/2;ring.receiveShadow=true;scene.add(ring);
  }
  // fountain: stone basin (solid rim), shimmering water, pedestal and a jade axolotl statue
  const stone=M(0xb8ad9f,{flatShading:false}),stoneD=M(0x9a8f84);
  box(PLAZA.x,py,PLAZA.z,4.2,.6,4.2,0xb8ad9f,0xb8ad9f).mesh.visible=false;
  scene.add(mesh(new THREE.CylinderGeometry(2.3,2.45,.6,32),stone,PLAZA.x,py+.3,PLAZA.z));
  const water=mesh(new THREE.CylinderGeometry(2.05,2.05,.06,32),new THREE.MeshStandardMaterial({color:0x3fc5d0,transparent:true,opacity:.8,roughness:.1,emissive:0x0b5560}),PLAZA.x,py+.55,PLAZA.z,false);scene.add(water);VILLAGE.water=water;
  scene.add(mesh(new THREE.CylinderGeometry(.45,.6,1.3,16),stoneD,PLAZA.x,py+1.1,PLAZA.z));
  const statue=makeAxo({body:0x2fb38a,glow:0x0b6a50,light:0x7fe0c0,deep:0x1a8f6a,tip:0x5fffd0});
  statue.g.scale.setScalar(1.25);statue.g.position.set(PLAZA.x,py+1.75,PLAZA.z);scene.add(statue.g);statue.inner.rotation.x=-.35;VILLAGE.statue=statue;
  // water drops arcing from the statue's mouth into the basin
  for(let i=0;i<14;i++){const d=mesh(new THREE.SphereGeometry(.09,8,6),M(0xbff6ff,{emissive:0x3a8fa0,transparent:true,opacity:.85}),0,0,0,false);scene.add(d);VILLAGE.drops.push({d,ph:i/14})}
  // benches facing the fountain and lamp posts on the diagonals
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2,bx=PLAZA.x+Math.cos(a)*4.1,bz=PLAZA.z+Math.sin(a)*4.1,g=new THREE.Group();
    g.position.set(bx,py,bz);g.rotation.y=Math.atan2(PLAZA.x-bx,PLAZA.z-bz);scene.add(g);
    g.add(mesh(new THREE.BoxGeometry(1.7,.12,.55),M(0x9a6a3a),0,.5,0));
    g.add(mesh(new THREE.BoxGeometry(1.7,.5,.1),M(0x9a6a3a),0,.8,-.28));
    for(const s of[-1,1])g.add(mesh(new THREE.BoxGeometry(.1,.5,.5),M(0x5a3f28),s*.75,.25,0));
    const lx=PLAZA.x+Math.cos(a)*6.3,lz=PLAZA.z+Math.sin(a)*6.3;
    scene.add(mesh(new THREE.CylinderGeometry(.07,.1,3.4,8),M(0x2f2a28),lx,py+1.7,lz));
    scene.add(mesh(new THREE.SphereGeometry(.28,12,10),new THREE.MeshBasicMaterial({color:0xffe9a8}),lx,py+3.5,lz,false));
  }
  // papel picado strung between the four lamp posts, around the plaza
  const PP=[0xe63946,0xffc83d,0x2a9d8f,0xff5d8f,0x9b5de5,0x00bbf9,0xf4a261];
  const lamp=i=>{const a=Math.PI/4+i*Math.PI/2;return[PLAZA.x+Math.cos(a)*6.3,PLAZA.z+Math.sin(a)*6.3]};
  for(let i=0;i<4;i++){
    const[ax,az]=lamp(i),[bx,bz]=lamp((i+1)%4),n=11;
    for(let k=1;k<n;k++){
      const u=k/n,x=ax+(bx-ax)*u,z=az+(bz-az)*u,sag=Math.sin(u*Math.PI)*.5;
      const fl=mesh(new THREE.PlaneGeometry(.45,.55),M(PP[(k+i)%PP.length],{side:THREE.DoubleSide,flatShading:false}),x,py+3.2-sag,z,false);
      fl.rotation.y=Math.atan2(bx-ax,bz-az)+Math.PI/2;VILLAGE.flags.push(fl);scene.add(fl);
    }
  }

  /* -- huts: a ring around the plaza (doors facing the fountain) and a row along the tail street -- */
  const walls=[0xf4a6b8,0x7fd1c7,0xffd166,0xc7a8e8,0xf7a072,0x9fd38a];
  const spots=[.5,-.5,1.1,-1.1,2,-2,2.65,-2.65,-Math.PI/2].map(a=>[PLAZA.x+Math.cos(a)*16,PLAZA.z+Math.sin(a)*8.5]);
  for(const x of[-27,-35])for(const z of[-93.6+DZ,-100.4+DZ])spots.push([x,z]);
  spots.forEach(([x,z],i)=>{
    const y=gy(x,z),toward=Math.abs(x)>20?Math.atan2(0,PLAZA.z-z):Math.atan2(PLAZA.x-x,PLAZA.z-z),g=new THREE.Group();
    g.position.set(x,y,z);g.rotation.y=toward;scene.add(g);HUTS.push([x,z]);
    box(x,y-.2,z,2.3,2.2,2.3,walls[i%6],walls[i%6]).mesh.visible=false;
    g.add(mesh(new THREE.CylinderGeometry(1.3,1.38,1.9,16),M(walls[i%6],{flatShading:false}),0,.95,0));
    g.add(mesh(new THREE.CylinderGeometry(1.4,1.4,.18,16),M(0xffffff),0,1.9,0,false));
    g.add(mesh(new THREE.BoxGeometry(.7,1.2,.1),M(0x6b4524),0,.6,1.33,false));                   // door
    for(const s of[-1,1])g.add(mesh(new THREE.BoxGeometry(.35,.35,.08),M(0x2f5a7a,{emissive:0x10303f}),s*.75,1.15,1.15,false));
    g.add(mesh(new THREE.ConeGeometry(1.85,1.3,12),M(0xd8b45a),0,2.6,0));
    g.add(mesh(new THREE.CylinderGeometry(1.86,1.95,.25,12,1,true),M(0xb8923c,{side:THREE.DoubleSide}),0,1.98,0,false));
    g.add(mesh(new THREE.CylinderGeometry(.18,.14,.3,8),M(0xc0623a),.75,.15,1.55,false));
    g.add(mesh(new THREE.SphereGeometry(.16,8,6),M([0xff9f1c,0xff5d8f,0xffffff][i%3]),.75,.38,1.55,false));
  });
  // papel picado across the two streets
  for(const x of[-22,-31,14]){
    for(const z of[PLAZA.z+2.3,PLAZA.z-2.3])scene.add(mesh(new THREE.CylinderGeometry(.05,.05,3.4,6),M(0x6b4524),x,gy(x,z)+1.7,z));
    for(let k=0;k<7;k++){
      const z=PLAZA.z+1.9-k*.63,sag=Math.sin(k/6*Math.PI)*.35,fl=mesh(new THREE.PlaneGeometry(.45,.55),M(PP[k],{side:THREE.DoubleSide,flatShading:false}),x,gy(x,PLAZA.z)+3.05-sag,z,false);
      fl.rotation.y=Math.PI/2;VILLAGE.flags.push(fl);scene.add(fl);
    }
  }
  // trees and flowers on the open ground, away from huts, paths, plaza and lab
  const free=(x,z,m)=>tOf(ISLANDS[3],x,z)<.78&&pathDist(x,z)>m&&Math.hypot(x-PLAZA.x,z-PLAZA.z)>PLAZA.r+1.6&&Math.hypot(x-LAB_XZ[0],z-LAB_XZ[1])>6&&HUTS.every(([hx,hz])=>Math.hypot(x-hx,z-hz)>2.8);
  let seed=5;const r=()=>(seed=(seed*16807)%2147483647)/2147483647,fl: number[][]=[];
  let n=0;for(let k=0;k<300&&n<9;k++){const x=-50+r()*86,z=-116+DZ+r()*40;if(free(x,z,2.6)){tree(x,z,gy(x,z)-.1,61+n);HUTS.push([x,z]);n++}}
  for(let k=0;k<900&&fl.length<130;k++){const x=-54+r()*92,z=-118+DZ+r()*46;if(free(x,z,1.5))fl.push([x,gy(x,z)+.25,z,.8+r()*.5])}
  scatter(new THREE.SphereGeometry(.16,6,4),fl,[0xff9f1c,0xffb703,0xff5d8f,0xffffff],{emissive:0x221100});
}
// the lab: an open dome on pillars over the transformation machine, in the axolotl's head
interface Lab{x:number;z:number;px:number;pz:number;state:string;t:number;cool:number;y:number;mx:number;mz:number;
  glow:Mesh<THREE.MeshBasicMaterial>;tanks:{tx:number;tz:number;bubs:THREE.Mesh[]}[];lights:THREE.Mesh[];spark:THREE.Mesh;
  plate:Mesh<THREE.MeshStandardMaterial>;sun:THREE.Group;doc:AxoRig;docPos:THREE.Vector3}
const LAB=({x:LAB_XZ[0],z:LAB_XZ[1],px:LAB_XZ[0]-2,pz:LAB_XZ[1],state:'idle',t:0,cool:0}) as Lab;   // px/pz: the jade pressure plate
{
  const y0=gy(LAB.x,LAB.z),white=M(0xf2f4f5,{flatShading:false}),metal=M(0x9aa7b0,{metalness:.6,roughness:.3,flatShading:false}),jade=M(0x1fc79c,{emissive:0x0b6a50,flatShading:false});
  LAB.y=y0+.3;
  box(LAB.x,y0,LAB.z,5.8,.3,5.8,0xf2f4f5,0xf2f4f5).mesh.visible=false;
  scene.add(mesh(new THREE.CylinderGeometry(4.2,4.3,.3,32),white,LAB.x,y0+.15,LAB.z));
  const rim=mesh(new THREE.TorusGeometry(4.05,.07,6,40),jade,LAB.x,y0+.31,LAB.z,false);rim.rotation.x=Math.PI/2;scene.add(rim);
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.52,px=LAB.x+Math.cos(a)*3.9,pz=LAB.z+Math.sin(a)*3.9;
    box(px,LAB.y,pz,.3,3,.3,0xf2f4f5,0xf2f4f5).mesh.visible=false;scene.add(mesh(new THREE.CylinderGeometry(.14,.16,3,10),white,px,LAB.y+1.5,pz))}
  const dome=mesh(new THREE.SphereGeometry(4.15,32,16,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0xbff3ff,transparent:true,opacity:.22,roughness:.05,metalness:.3,side:THREE.DoubleSide,depthWrite:false}),LAB.x,LAB.y+3,LAB.z,false);scene.add(dome);
  const domeRim=mesh(new THREE.TorusGeometry(4.15,.09,6,40),metal,LAB.x,LAB.y+3,LAB.z,false);domeRim.rotation.x=Math.PI/2;scene.add(domeRim);
  // the machine: pedestal, glass chamber, bubbling tanks, pipes, control panel and a sparking antenna
  const mx=LAB.x+1.6,mz=LAB.z;LAB.mx=mx;LAB.mz=mz;
  box(mx,LAB.y,mz,1.8,.5,1.8,0x9aa7b0,0x9aa7b0).mesh.visible=false;
  scene.add(mesh(new THREE.CylinderGeometry(.95,1.05,.5,20),metal,mx,LAB.y+.25,mz));
  scene.add(mesh(new THREE.CylinderGeometry(.75,.75,2,24,1,true),new THREE.MeshStandardMaterial({color:0xd8fbff,transparent:true,opacity:.28,roughness:.05,side:THREE.DoubleSide,depthWrite:false}),mx,LAB.y+1.5,mz,false));
  scene.add(mesh(new THREE.CylinderGeometry(.85,.85,.25,20),metal,mx,LAB.y+2.6,mz));
  LAB.glow=mesh(new THREE.CylinderGeometry(.7,.7,.06,20),new THREE.MeshBasicMaterial({color:0x5fffd0,transparent:true,opacity:.5}),mx,LAB.y+.53,mz,false);scene.add(LAB.glow);
  LAB.tanks=[];
  for(const s of[-1,1]){
    const tx=mx+.2,tz=mz+s*1.8;
    scene.add(mesh(new THREE.CylinderGeometry(.42,.42,1.6,16),new THREE.MeshStandardMaterial({color:0x7dffb0,transparent:true,opacity:.55,emissive:0x1f8f50,emissiveIntensity:.6,flatShading:false}),tx,LAB.y+.8,tz,false));
    scene.add(mesh(new THREE.CylinderGeometry(.48,.48,.15,16),metal,tx,LAB.y+1.65,tz));
    scene.add(mesh(new THREE.CylinderGeometry(.48,.48,.15,16),metal,tx,LAB.y+.07,tz));
    const pipe=mesh(new THREE.TorusGeometry(.9,.07,8,16,Math.PI),metal,(mx+tx)/2-.1,LAB.y+1.75,(mz+tz)/2,false);pipe.rotation.y=Math.PI/2;scene.add(pipe);
    const bubs: THREE.Mesh[]=[];for(let k=0;k<4;k++){const b=mesh(new THREE.SphereGeometry(.06,8,6),M(0xe8fff0,{emissive:0x88ffcc}),tx,LAB.y+.2+k*.35,tz,false);scene.add(b);bubs.push(b)}
    LAB.tanks.push({tx,tz,bubs});
  }
  // control panel with blinking buttons
  const panel=mesh(new THREE.BoxGeometry(.3,1,1.2),metal,mx+1.5,LAB.y+.9,mz-.2);panel.rotation.z=.25;scene.add(panel);
  LAB.lights=[0xff3b3b,0xffe14a,0x5fffd0,0x00bbf9].map((c,i)=>{const l=mesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:c}),mx+1.33,LAB.y+1.15-Math.floor(i/2)*.3,mz-.5+(i%2)*.5,false);scene.add(l);return l});
  scene.add(mesh(new THREE.CylinderGeometry(.04,.06,2,6),metal,mx+.9,LAB.y+3.6,mz+.9));
  LAB.spark=mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshBasicMaterial({color:0x9ff0ff}),mx+.9,LAB.y+4.65,mz+.9,false);scene.add(LAB.spark);
  // jade pressure plate in front of the machine
  LAB.plate=mesh(new THREE.CylinderGeometry(.75,.75,.06,24),new THREE.MeshStandardMaterial({color:0x1fc79c,emissive:0x0b6a50,emissiveIntensity:.6,flatShading:false}),LAB.px,LAB.y+.03,LAB.pz,false);scene.add(LAB.plate);
  // the sun that appears in the chamber during a transformation
  LAB.sun=makeSun();LAB.sun.scale.setScalar(.6);LAB.sun.position.set(mx,LAB.y+1.5,mz);LAB.sun.visible=false;scene.add(LAB.sun);
  // Dr. Axolotl: a white (leucistic) axolotl with lab goggles
  const doc=makeAxo({body:0xf7f1f3,glow:0xffb0c8,light:0xffffff,deep:0xe0507c,tip:0xff9ec0});
  doc.g.position.set(LAB.x-1.2,LAB.y,LAB.z+2.2);doc.g.rotation.y=Math.PI*1.1;scene.add(doc.g);
  for(const s of[-1,1]){const gg=mesh(new THREE.CylinderGeometry(.15,.15,.1,14),M(0x2f5a7a,{emissive:0x0f3050,transparent:true,opacity:.85}),s*.26,.12,.47,false);gg.rotation.x=Math.PI/2;doc.head.add(gg)}
  const strap=mesh(new THREE.TorusGeometry(.56,.03,6,24),M(0x3b2a1a),0,.12,0,false);strap.rotation.x=Math.PI/2;doc.head.add(strap);
  LAB.doc=doc;LAB.docPos=doc.g.position.clone();
}
// villagers: grown-ups to start with; every transformed sun adds a baby that joins them
export const VILLAGE_SPOTS=[[-4.5,-97],[4.5,-97],[0,-92.5],[0,-101.5],[-3.2,-93.8],[3.2,-100.2],[-12,-97],[-20,-97],[-31,-97],[-41,-97],[11,-97],[18,-97]].map(([x,z])=>[x,z+DZ]);
export const BABY_PALS=[{body:0xffaccb},{body:0xf2c46b,deep:0xd9733a,tip:0xf5a86a,light:0xfbe6b4},{body:0x9fc8e8,deep:0x5b8fd9,tip:0xbfe0ff,light:0xe0f0ff},{body:0xc7a8e8,deep:0x8f5fd0,tip:0xe0c8ff,light:0xf0e6ff},{body:0x9fe0c0,deep:0x2fa37f,tip:0xbff0da,light:0xe6fff4}];
export function villager(pal,x,z,scale=1,baby=false){
  const a=makeAxo(pal);a.g.scale.setScalar(scale);a.g.position.set(x,gy(x,z),z);scene.add(a.g);
  const p: Villager={a,pos:new V(x,gy(x,z),z),target:null,wait:1+Math.random()*3,speed:baby?2.1:1.3,baby,anim:Math.random()*6};
  VILLAGE.people.push(p);return p;
}
villager({body:0x8a6a4a,deep:0x6b4a2e,tip:0xa88a6a,light:0xc8b09a,glow:0x5a3a1a},-12,-97+DZ);
villager({body:0x3a3540,deep:0x5a4a60,tip:0x6a5a70,light:0x8a8090,glow:0x2a2030},-3,-93+DZ);
villager({body:0xf2c46b,deep:0xd9733a,tip:0xf5a86a,light:0xfbe6b4,glow:0xd99a2b},4,-101+DZ);
villager({body:0xd8d0c8,deep:0xc0392b,tip:0xff8f8f,light:0xffffff,glow:0xffb0b0},-25,-97+DZ);
villager({body:0x7a8a5a,deep:0x4f6a3a,tip:0x9fb07a,light:0xc8d0b0,glow:0x3a4a2a},12,-97+DZ);
const labGround=(x,z)=>Math.hypot(x-LAB.x,z-LAB.z)<4.2?LAB.y:gy(x,z);
export function updateVillage(dt){
  // villagers wander between spots along the street
  for(const p of VILLAGE.people){
    const a=p.a;
    if(p.target){
      const d=new V(p.target[0]-p.pos.x,0,p.target[1]-p.pos.z),l=d.length();
      if(l<.3){p.target=null;p.wait=1.5+Math.random()*4}
      else{d.normalize();p.pos.x+=d.x*p.speed*dt;p.pos.z+=d.z*p.speed*dt;a.g.rotation.y=lerpAng(a.g.rotation.y,Math.atan2(d.x,d.z),Math.min(1,dt*6));p.anim+=dt*8}
    }else{p.wait-=dt;if(p.wait<=0)p.target=VILLAGE_SPOTS[Math.floor(Math.random()*VILLAGE_SPOTS.length)].map(v=>v+(Math.random()-.5)*1.6)}
    {const fx=p.pos.x-PLAZA.x,fz=p.pos.z-PLAZA.z,fd=Math.hypot(fx,fz)||1;if(fd<2.9){p.pos.x=PLAZA.x+fx/fd*2.9;p.pos.z=PLAZA.z+fz/fd*2.9}}
    p.pos.y=labGround(p.pos.x,p.pos.z)+(p.baby&&p.target?Math.abs(Math.sin(p.anim))*.15:0);
    a.g.position.copy(p.pos);
    const mv=p.target?1:0;a.legs.forEach((l,i)=>l.rotation.x=Math.sin(p.anim*1.3+(i===0||i===3?0:Math.PI))*.8*mv);
    a.tail.rotation.y=Math.sin(S.time*2+p.anim)*.3;a.gills.forEach((g,i)=>g.rotation.z=g.userData.base+Math.sin(S.time*5+i+p.anim)*.12);
    const bl=((S.time+p.anim)%4.2)<.12?.12:1;a.eyes.forEach(e=>e.scale.y=bl);
  }
  for(const[i,f]of VILLAGE.flags.entries())f.rotation.x=Math.sin(S.time*3+i*.7)*.25;
  // fountain: drops arc out of the statue in four directions and fall into the basin
  for(const[i,d]of VILLAGE.drops.entries()){const u=(S.time*.6+d.ph)%1,a=(i%4)*Math.PI/2+.4,rr=.3+u*1.6;d.d.position.set(PLAZA.x+Math.cos(a)*rr,PLAZA.y+2.7+u*1.1-u*u*2.6,PLAZA.z+Math.sin(a)*rr)}
  VILLAGE.water.material.emissiveIntensity=.6+.25*Math.sin(S.time*3);VILLAGE.statue.gills.forEach((g,i)=>g.rotation.z=g.userData.base+Math.sin(S.time*2+i)*.08);
  // lab ambience
  const L=LAB;L.lights.forEach((l,i)=>l.visible=Math.sin(S.time*(3+i)+i)>-.3);
  L.spark.scale.setScalar(.7+Math.random()*.6*(L.state==='charge'?2:1));
  L.tanks.forEach(t=>t.bubs.forEach((b,k)=>{b.position.y+=dt*(.5+k*.1);if(b.position.y>L.y+1.5)b.position.y=L.y+.15;b.position.x=t.tx+Math.sin(S.time*4+k)*.12}));
  L.doc.gills.forEach((g,i)=>g.rotation.z=g.userData.base+Math.sin(S.time*4+i)*.1);
  const dbl=((S.time+2.1)%3.9)<.12?.12:1;L.doc.eyes.forEach(e=>e.scale.y=dbl);
  if(S.zone!=='world')return;
  // Dr. Axolotl talks when Axo comes close
  VILLAGE.talkCool-=dt;
  if(S.running&&P.pos.distanceTo(L.docPos)<3.6&&VILLAGE.talkCool<=0){toast(DOC_LINES[VILLAGE.talkIdx%DOC_LINES.length],false,4.5);VILLAGE.talkIdx++;VILLAGE.talkCool=5.5}
  // the transformation: stand on the plate; each collected sun not yet used becomes a baby axolotl
  const taken=suns.filter(s=>s.taken).length,pending=taken-VILLAGE.born;
  const onPlate=Math.hypot(P.pos.x-L.px,P.pos.z-L.pz)<.9&&P.onGround;
  L.cool-=dt;L.t-=dt;
  L.plate.material.emissiveIntensity=onPlate?1.4:.6+.2*Math.sin(S.time*3);
  if(L.state==='idle'){
    L.glow.material.opacity=.35+.15*Math.sin(S.time*2);
    if(onPlate&&L.cool<=0){
      if(pending>0){L.state='charge';L.t=1.6;L.sun.visible=true;L.sun.scale.setScalar(.1);sfx(200,1.6,'sawtooth',.04,4);toast('¡La máquina se enciende!',false,1.4)}
      else{toast(taken===0?'Aún no tienes Soles de Jade. ¡Búscalos en los canales!':VILLAGE.born>=5?'¡La aldea ya está completa!':'Ya transformaste todos tus soles. ¡Trae más!',false,2.5);L.cool=3.5}
    }
  }else if(L.state==='charge'){
    const k=1-Math.max(0,L.t)/1.6;L.sun.scale.setScalar(.1+.55*k);L.sun.rotation.y+=dt*(4+k*20);L.glow.material.opacity=.5+.5*k;
    if(L.t<=0){L.state='flash';L.t=.35;burst(new V(L.mx,L.y+1.5,L.mz),0xffffff,16,6);burst(new V(L.mx,L.y+1.5,L.mz),0x5fffd0,12,5);jingle();S.shake=.2}
  }else if(L.state==='flash'){
    if(L.t<=0){
      L.sun.visible=false;L.state='release';L.t=1.2;
      const pal=BABY_PALS[VILLAGE.born%BABY_PALS.length];VILLAGE.born++;
      const b=villager(pal,L.mx,L.mz,.55,true);b.wait=99;b.target=[L.x-3.2,L.z+(Math.random()-.5)*2];
      toast(`¡Nació un ajolote! (${VILLAGE.born}/5)`,true,3);
      if(VILLAGE.born===5)setTimeout(()=>toast('¡La Aldea Ajolote está completa: cinco nuevos ajolotes!',true,4),3200);
    }
  }else if(L.state==='release'){if(L.t<=0){L.state='idle';L.cool=.8}}
}
