import * as THREE from 'three';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { canvasTex } from '../render/textures';
import { terrainH } from './terrain';
import { box, mover } from '../core/physics';
import { pyr, south } from './layout';

// wooden docks on the shores; each trajinera shuttles between the ends of its two docks
// scan from (x,z) along one axis until the ground drops below the waterline
export function shoreAlong(x,z,axis,dir){const p={x,z};const s=p[axis];while(terrainH(p.x,p.z)>-.25&&Math.abs(p[axis]-s)<40)p[axis]+=dir*.1;return p[axis]}
const[PYR_SCAN_X]=pyr(50,10),[,ISLE_SCAN_Z]=south(0,-50);
const DOCK_A=shoreAlong(10,10,'x',1)+2.1,DOCK_B=shoreAlong(PYR_SCAN_X,10,'x',-1)-2.1;  // main island <-> pyramid (both docks on the z = 10 lane)
const DOCK_C=shoreAlong(0,ISLE_SCAN_Z,'z',1)+1.4,DOCK_D=shoreAlong(0,-5,'z',-1)-1.4;   // Fisherman's Isle <-> main island
const plankTex=canvasTex(g=>{g.fillStyle='#b98a52';g.fillRect(0,0,64,64);g.fillStyle='#8a5f33';for(let i=0;i<64;i+=11)g.fillRect(i,0,2,64);g.fillStyle='#6b4524';g.fillRect(4,10,2,2);g.fillRect(26,40,2,2);g.fillRect(48,20,2,2)});
plankTex.wrapS=plankTex.wrapT=THREE.RepeatWrapping;
// a1..a2 along the dock's length; 'fixed' is the other coordinate
export function dock(a1,a2,alongZ=false,fixed=10){
  const w=a2-a1,c=(a1+a2)/2,t=plankTex.clone();t.needsUpdate=true;
  if(alongZ){t.center.set(.5,.5);t.rotation=Math.PI/2;t.repeat.set(w/1.5,1)}else t.repeat.set(w/1.5,1);
  const top=new THREE.MeshStandardMaterial({map:t,roughness:.9}),side=M(0x8a5f33);
  const P2=(a,b)=>alongZ?[b,a]:[a,b];   // (along, across) -> (x, z)
  const[cx,cz]=P2(c,fixed),[bw,bd]=alongZ?[2.6,w]:[w,2.6];
  const s=box(cx,-.1,cz,bw,.3,bd,0,0);s.mesh.material=[side,side,top,side,side,side];
  for(let a=a1+.4;a<a2;a+=2)for(const o of[-1.2,1.2]){const[x,z]=P2(a,fixed+o);scene.add(mesh(new THREE.CylinderGeometry(.12,.14,2.6,6),M(0x6b4524),x,-1.3,z))}
  for(const o of[-1.25,1.25]){const[x,z]=P2(c,fixed+o);scene.add(mesh(new THREE.BoxGeometry(alongZ?.12:w,.12,alongZ?w:.12),M(0x7a4f2a),x,.55,z))}
}
dock(DOCK_A-5,DOCK_A);dock(DOCK_B,DOCK_B+5);
dock(DOCK_C-5,DOCK_C,true,0);dock(DOCK_D,DOCK_D+5,true,0);
// colourful trajineras (moving platforms); decorations are built along x and turned for a z-axis boat
function trajinera(cx,cz,axis,amp,phase=0){
  const alongZ=axis==='z',s=mover(box(cx,-.9,cz,alongZ?3:6,1.1,alongZ?6:3,0x1aa3a3,0x8a5a3b),axis,amp,.45,phase);
  const deco=new THREE.Group();deco.rotation.y=alongZ?Math.PI/2:0;s.mesh.add(deco);
  [0xe63946,0xffc83d,0x2a9d8f,0xf4a261,0xe0507c].forEach((c,i)=>{for(const sd of[-1,1])deco.add(mesh(new THREE.BoxGeometry(1.2,.3,.04),M(c),-2.4+i*1.2,.15,sd*1.52))});
  for(const ex of[-2.7,2.7]){
    for(const sd of[-1,1])deco.add(mesh(new THREE.BoxGeometry(.15,1.9,.15),M(0xffc83d),ex,1.5,sd*1.3));
    deco.add(mesh(new THREE.BoxGeometry(.3,.5,2.9),M(0xe63946),ex,2.6,0));
    deco.add(mesh(new THREE.BoxGeometry(.32,.18,2.2),M(0x2a9d8f),ex,2.6,0));
  }
  return s;
}
export const BOAT_C=(DOCK_A+DOCK_B)/2,BOAT_AMP=Math.max(.5,(DOCK_B-DOCK_A)/2-3.05);
export const boat=trajinera(BOAT_C,10,'x',BOAT_AMP);
const FERRY_C=(DOCK_C+DOCK_D)/2,FERRY_AMP=Math.max(.5,(DOCK_D-DOCK_C)/2-3.05);
export const ferry=trajinera(0,FERRY_C,'z',FERRY_AMP,1.2);
