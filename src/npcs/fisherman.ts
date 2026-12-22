import * as THREE from 'three';
import { S } from '../core/state';
import { V } from '../core/util';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { sfx } from '../audio/sfx';
import { ISLANDS, gy, islandR } from '../world/terrain';
import { box } from '../core/physics';
import { makeAxo } from '../entities/characters';
import { P } from '../entities/player';
import { toast } from '../ui/toast';
import { burst } from '../entities/actions';
import { waveH } from '../world/water';
import { SOUTH_OFFSET } from '../world/layout';

/* ---------- Fisherman's Isle: the starting island ---------- */
// Grandpa Axolotl (a golden axolotl in a straw hat) fishes from a rock on the west shore and
// gives Axo tips when it walks up to him. Also: a palapa hut, a sign, a bucket of fish.
const FISHER_LINES=[
  'Abuelo Ajolote: ¡Hola, Axo! Los canales perdieron sus cinco Soles de Jade.',
  'Abuelo Ajolote: Busca los rayos de luz verde: ahí brillan los soles.',
  'Abuelo Ajolote: Toma la trajinera del muelle; te lleva a la isla grande.',
  'Abuelo Ajolote: Las ranas saltan altísimo. Lánzales a Burbu y verás.',
  'Abuelo Ajolote: Si un cocodrilo te persigue, ¡bucea hondo!',
  'Abuelo Ajolote: Detrás de ti, cruzando el puente, está la Aldea Ajolote. ¡Visita el laboratorio!',
  'Abuelo Ajolote: Shh… que se espantan los peces.'
];
const fisher=(()=>{
  const I=ISLANDS[2],th=Math.PI,r=islandR(I,th)*.86,x=I.cx+Math.cos(th)*r,z=I.cz+Math.sin(th)*r,y=gy(x,z);
  // rock seat (solid) with the old axolotl on top, facing the water (west)
  box(x,y-.2,z,1.5,.9,1.5,0x8f8a80,0x8f8a80).mesh.visible=false;
  const rock=mesh(new THREE.DodecahedronGeometry(.85,0),M(0x8f8a80),x,y+.2,z);rock.scale.set(1,.6,1);scene.add(rock);
  const a=makeAxo({body:0xf2c46b,glow:0xd99a2b,light:0xfbe6b4,deep:0xd9733a,tip:0xf5a86a});
  a.g.position.set(x,y+.7,z);a.g.rotation.y=-Math.PI/2;a.inner.rotation.x=-.12;scene.add(a.g);
  const dark=M(0x3b2a1a,{flatShading:false}),straw=M(0xe2c27a),band=M(0xc0392b);
  // round glasses
  for(const s of[-1,1]){const ring=mesh(new THREE.TorusGeometry(.15,.022,8,20),dark,s*.27,.08,.5,false);ring.rotation.y=s*.28;a.head.add(ring)}
  a.head.add(mesh(new THREE.BoxGeometry(.16,.025,.025),dark,0,.1,.55,false));
  // straw hat
  a.head.add(mesh(new THREE.CylinderGeometry(.85,.85,.05,24),straw,0,.48,0));
  a.head.add(mesh(new THREE.CylinderGeometry(.34,.4,.36,20),straw,0,.67,0));
  a.head.add(mesh(new THREE.CylinderGeometry(.41,.41,.08,20),band,0,.52,0,false));
  // fishing rod from the hands, out over the water; the line hangs from its tip to a bobber
  const rodG=new THREE.Group();rodG.position.set(.32,.7,.6);rodG.rotation.set(1.05,0,-.08);a.g.add(rodG);
  rodG.add(mesh(new THREE.CylinderGeometry(.025,.045,2.6,6),M(0x8a5f33),0,1.3,0,false));
  rodG.add(mesh(new THREE.CylinderGeometry(.07,.07,.12,10),M(0x555555),0,.25,0,false));      // reel
  const tip=new THREE.Object3D();tip.position.y=2.6;rodG.add(tip);
  const line=mesh(new THREE.CylinderGeometry(.008,.008,1,4),new THREE.MeshBasicMaterial({color:0xf4f4f4}),0,0,0,false);scene.add(line);
  const bob=new THREE.Group();bob.add(mesh(new THREE.SphereGeometry(.12,10,8),M(0xe63946,{flatShading:false}),0,.04,0,false));
  bob.add(mesh(new THREE.SphereGeometry(.12,10,8,0,Math.PI*2,Math.PI/2,Math.PI/2),M(0xffffff,{flatShading:false}),0,.04,0,false));scene.add(bob);
  const bx=x-4.6,bz=z+.3;
  // bucket of fish beside him
  const bucket=new THREE.Group();bucket.position.set(x+.4,gy(x+.4,z-1.4),z-1.4);scene.add(bucket);
  bucket.add(mesh(new THREE.CylinderGeometry(.32,.26,.5,12,1,true),M(0x6f8a9a,{side:THREE.DoubleSide,metalness:.4}),0,.25,0));
  bucket.add(mesh(new THREE.CylinderGeometry(.3,.3,.04,12),M(0x2f7fa0),0,.4,0,false));
  for(const[fx,fz,c]of[[.08,0,0xffb703],[-.1,.06,0xff7f50]]){const f=mesh(new THREE.SphereGeometry(.1,8,6),M(c),fx,.48,fz,false);f.scale.set(.5,.8,1.4);f.rotation.x=-1;bucket.add(f)}
  // a "!" bubble over his head until Axo has talked to him
  const ex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!;g.fillStyle='#fff';g.beginPath();g.arc(32,30,26,0,7);g.fill();g.fillStyle='#e0507c';g.font='bold 40px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('!',32,32);return new THREE.CanvasTexture(c)})();
  const mark=new THREE.Sprite(new THREE.SpriteMaterial({map:ex,depthWrite:false}));mark.scale.set(.8,.8,.8);mark.position.set(x,y+3.2,z);scene.add(mark);
  return{a,pos:new V(x,y+.7,z),rodG,tip,line,bob,bx,bz,mark,t:4,bite:0,cool:0,idx:0,met:false};
})();
// palapa hut on the little hill: four posts (solid) under a thatched roof
{
  const hx=3.6+SOUTH_OFFSET.x,hz=-58.6+SOUTH_OFFSET.z,hy=gy(hx,hz);
  for(const dx of[-1.5,1.5])for(const dz of[-1.5,1.5]){
    box(hx+dx,hy-.3,hz+dz,.25,2.6,.25,0x6b4524,0x6b4524);
  }
  const thatch=M(0xd8b45a),thatchD=M(0xb8923c);
  const roof=mesh(new THREE.ConeGeometry(2.7,1.7,10),thatch,hx,hy+3.05,hz);scene.add(roof);
  const fringe=mesh(new THREE.CylinderGeometry(2.72,2.85,.35,10,1,true),thatchD,hx,hy+2.2,hz);fringe.material.side=THREE.DoubleSide;scene.add(fringe);
  scene.add(mesh(new THREE.SphereGeometry(.18,8,6),thatchD,hx,hy+3.95,hz));
  // hammock slung between two posts
  const ham=mesh(new THREE.SphereGeometry(1,16,8,0,Math.PI*2,Math.PI/2,Math.PI/2),M(0xe63946,{side:THREE.DoubleSide}),hx,hy+1.3,hz+1.5,false);ham.scale.set(1.45,.35,.3);scene.add(ham);
  // a fishing net drying on two sticks
  for(const dx of[-1,1])scene.add(mesh(new THREE.CylinderGeometry(.05,.05,1.6,5),M(0x6b4524),hx-3.6+dx,hy+.6,hz+2.6));
  const net=mesh(new THREE.PlaneGeometry(2,1.1,8,4),new THREE.MeshBasicMaterial({color:0xd9cfa8,wireframe:true}),hx-3.6,hy+.85,hz+2.6,false);scene.add(net);
}
// wooden sign by the path
{
  const sx=2+SOUTH_OFFSET.x,sz=-47.5+SOUTH_OFFSET.z,sy=gy(sx,sz);
  scene.add(mesh(new THREE.CylinderGeometry(.07,.08,1.6,6),M(0x6b4524),sx,sy+.8,sz));
  const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d')!;
  g.fillStyle='#b98a52';g.fillRect(0,0,256,128);g.strokeStyle='#6b4524';g.lineWidth=8;g.strokeRect(4,4,248,120);
  g.fillStyle='#3b2a1a';g.font='bold 30px sans-serif';g.textAlign='center';g.fillText('Isla del Pescador',128,52);g.font='bold 26px sans-serif';g.fillText('Muelle ↑',128,96);
  const board=mesh(new THREE.BoxGeometry(1.5,.75,.08),[M(0x8a5f33),M(0x8a5f33),M(0x8a5f33),M(0x8a5f33),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c)}),M(0x8a5f33)],sx,sy+1.55,sz);
  board.rotation.y=Math.PI;scene.add(board);
}
export function updateFisher(dt){
  const f=fisher,a=f.a;
  a.gills.forEach((g,i)=>g.rotation.z=g.userData.base+Math.sin(S.time*3+i)*.1);
  const blink=((S.time+.7)%4.6)<.12?.12:1;a.eyes.forEach(e=>e.scale.y=blink);
  a.tail.rotation.y=Math.sin(S.time*1.2)*.2;
  // a fish nibbles every few seconds: the bobber dips, the rod twitches, a little splash
  f.t-=dt;if(f.t<=0){f.t=5+Math.random()*6;f.bite=.9;burst(new V(f.bx,WATER_Y+.1,f.bz),0xdff9ff,4,2)}
  f.bite=Math.max(0,f.bite-dt);
  const dip=f.bite>0?Math.abs(Math.sin(f.bite*Math.PI*3))*.25:0;
  f.rodG.rotation.x=1.05-(f.bite>0?.12*Math.sin(f.bite*20):0)+Math.sin(S.time*.9)*.02;
  f.bob.position.set(f.bx,WATER_Y+waveH(f.bx,f.bz)+.02-dip,f.bz);
  // stretch the line from the rod tip to the bobber
  const tp=new V();f.tip.getWorldPosition(tp);const d=new V().subVectors(f.bob.position,tp),len=d.length()||1;
  f.line.position.copy(tp).addScaledVector(d,.5);f.line.scale.set(1,len,1);f.line.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());
  f.mark.visible=!f.met;f.mark.position.y=f.pos.y+2.5+Math.sin(S.time*3)*.12;
  // chat when Axo walks up
  f.cool-=dt;
  if(S.running&&S.zone==='world'&&P.pos.distanceTo(f.pos)<3.8&&f.cool<=0){
    toast(FISHER_LINES[f.idx%FISHER_LINES.length],false,4.5);f.idx++;f.cool=5.5;f.met=true;sfx(660,.08,'triangle',.05,1.3);
  }
}
