import * as THREE from 'three';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { ISLANDS, gy, islandR, pathDist } from './terrain';
import { box } from '../core/physics';
import { garden, PILLAR_XZ, main } from './layout';

// trees (ahuejotes)
const LEAVES=[0x2c6e2f,0x3a8636,0x4a9c40,0x5bb04a,0x6fc257],BARK=0x5e3f26,BARK_D=0x47301c;
const leafGeo=[0,1,2].map(d=>new THREE.IcosahedronGeometry(1,d?1:0));
// about one tree in three (decided by its seed) is a cherry tree
export const isCherry=(seed:number)=>seed%3===0;
export function tree(x,z,y=0,seed=1){
  if(isCherry(seed))return cherryTree(x,z,y,seed);
  box(x,y,z,.6,9,.6,0x6b4a2e,0x6b4a2e,{tree:true}).mesh.visible=false;      // invisible collision column up into the crown
  let s=seed*9301+49297;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=r()*6.3;scene.add(g);
  const H=4.6+r()*.8;
  // tapered trunk with bark bands
  g.add(mesh(new THREE.CylinderGeometry(.17,.36,H,8),M(BARK),0,H/2,0));
  for(let i=0;i<5;i++){const by=.5+i*H/5.5,rb=.36-.19*(by/H)+.02;const b=mesh(new THREE.CylinderGeometry(rb,rb+.01,.08,8),M(BARK_D),0,by,0,false);g.add(b)}
  // roots spreading into the ground
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+r()*.5,rt=mesh(new THREE.ConeGeometry(.13,1,5),M(BARK),Math.cos(a)*.38,.12,Math.sin(a)*.38);rt.rotation.set(Math.sin(a)*1.25,0,-Math.cos(a)*1.25);g.add(rt)}
  // branches reaching up and out
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2+r(),by=2.6+i*.45,len=1.1+r()*.6;
    const br=new THREE.Group();br.position.set(0,by,0);br.rotation.set(0,a,0);
    const st=mesh(new THREE.CylinderGeometry(.04,.08,len,5),M(BARK),0,len/2,0);br.add(st);
    const tilt=new THREE.Group();tilt.rotation.z=-.55;tilt.add(br.children[0]);br.add(tilt);
    g.add(br);
  }
  // columnar crown built from layered leaf clusters, widest just below the middle
  const layers=8;
  for(let i=0;i<layers;i++){
    const t=i/(layers-1),ly=3+i*.95,w=.45+1.15*Math.sin(Math.PI*Math.min(1,t*1.15+.08));
    const n=i===layers-1?1:3+(i%2);
    for(let k=0;k<n;k++){
      const a=k/n*Math.PI*2+i*.7,off=n>1?w*.45:0;
      const c=mesh(leafGeo[1],M(LEAVES[(i+k)%LEAVES.length]),Math.cos(a)*off,ly+r()*.3,Math.sin(a)*off);
      const sz=w*(.6+r()*.25);c.scale.set(sz,sz*1.25,sz);c.rotation.set(r()*3,r()*3,0);g.add(c);
    }
    // central core so no gaps show through
    const core=mesh(leafGeo[0],M(LEAVES[i%2]),0,ly,0,false);core.scale.set(w*.75,.8,w*.75);g.add(core);
  }
  // small hanging tufts with lighter tips
  for(let i=0;i<10;i++){
    const a=r()*Math.PI*2,ty=3.4+r()*5,tw=.9+1.1*Math.sin(Math.PI*Math.min(1,(ty-3)/7.5+.08));
    const tf=mesh(leafGeo[0],M(LEAVES[3+(i%2)]),Math.cos(a)*tw,ty,Math.sin(a)*tw,false);tf.scale.set(.32,.42,.32);g.add(tf);
  }
  g.add(mesh(new THREE.ConeGeometry(.35,1.1,6),M(LEAVES[4]),0,3+layers*.95+.2,0));
}
/* ---------- cherry trees (cerezos) ---------- */
const BARK_CH=0x4a2a22,BARK_CH_D=0x3a2019,BLOSSOM=[0xffb7c5,0xff9ebb,0xffc8d6,0xf7a1b5],BLOSSOM_W=0xffffff,PETALS=[0xffb7c5,0xffc8d6,0xff9ebb,0xffe3ea];
const petalMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.9,flatShading:false});
function cherryTree(x,z,y,seed){
  let s=seed*9301+49297;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=r()*6.3;scene.add(g);
  // the whole tree leans a little, pivoting at the base
  const lean=new THREE.Group();lean.rotation.set((r()-.5)*.14,0,(r()-.5)*.2);g.add(lean);
  // short, thick trunk with darker bark bands
  const H=2.6+r()*.7;
  // invisible collision column up to the top of the blossom dome (cy+1.05 plus the top blob's half height),
  // so whoever lands on the tree stands on the canopy instead of floating above it
  box(x,y,z,.6,H+.95+1.9,.6,0x6b4a2e,0x6b4a2e,{tree:true}).mesh.visible=false;
  lean.add(mesh(new THREE.CylinderGeometry(.27,.52,H,8),M(BARK_CH),0,H/2,0));
  for(let i=0;i<3;i++){const by=.5+i*H/3.4,rb=.52-.25*(by/H)+.02;lean.add(mesh(new THREE.CylinderGeometry(rb,rb+.01,.07,8),M(BARK_CH_D),0,by,0,false))}
  for(let i=0;i<4;i++){const a=i/4*Math.PI*2+r()*.6,rt=mesh(new THREE.ConeGeometry(.15,1,5),M(BARK_CH),Math.cos(a)*.5,.12,Math.sin(a)*.5);rt.rotation.set(Math.sin(a)*1.25,0,-Math.cos(a)*1.25);lean.add(rt)}
  // spreading branches, each ending under a blossom cluster
  const nb=5,tips: number[][]=[];
  for(let i=0;i<nb;i++){
    const a=i/nb*Math.PI*2+r()*.7,by=H*.72+r()*.45,len=1.7+r()*.7,tilt=.95+r()*.3;
    const br=new THREE.Group();br.position.set(0,by,0);br.rotation.y=a;lean.add(br);
    const tl=new THREE.Group();tl.rotation.z=-tilt;br.add(tl);
    tl.add(mesh(new THREE.CylinderGeometry(.07,.15,len,5),M(BARK_CH),0,len/2,0));
    tips.push([Math.sin(a)*Math.sin(tilt)*len,by+Math.cos(tilt)*len,Math.cos(a)*Math.sin(tilt)*len]);
  }
  // broad rounded canopy of clustered blossom blobs: a squashed ball over the branch tips
  const cy=H+.95,blob=(bx,by,bz,sz)=>{
    const white=r()<.1,c=mesh(leafGeo[1],M(white?BLOSSOM_W:BLOSSOM[Math.floor(r()*BLOSSOM.length)],{emissive:0x2a0a14}),bx,by,bz);
    c.scale.set(sz,sz*.82,sz);c.rotation.set(r()*3,r()*3,0);lean.add(c);
  };
  const N=13;
  for(let i=0;i<N;i++){                                    // fibonacci layout over the upper dome
    const u=(i+.5)/N,a=i*2.399,ph=Math.acos(1-u*.95),rr=2.2;
    blob(Math.sin(ph)*Math.cos(a)*rr,cy+Math.cos(ph)*1.25-.2,Math.sin(ph)*Math.sin(a)*rr,1.0+r()*.5);
  }
  for(const[tx,ty,tz]of tips)blob(tx*1.15,ty+.15,tz*1.15,.95+r()*.35);       // clusters sitting on the branch tips
  blob(0,cy+.2,0,1.35);                                                      // core, so no gaps show through
  for(let i=0;i<3;i++){const a=r()*6.3;blob(Math.cos(a)*1.5,cy-.9-r()*.3,Math.sin(a)*1.5,.7+r()*.2)}   // low drooping clusters
  // fallen petals: one merged mesh of tiny flat quads scattered under the crown
  const n=18,pos=new Float32Array(n*12),col=new Float32Array(n*12),idx: number[]=[],c=new THREE.Color();
  const terrainBased=Math.abs(y-(gy(x,z)-.1))<.6;
  for(let i=0;i<n;i++){
    const a=r()*6.3,d=.8+Math.sqrt(r())*2.4,px=Math.cos(a)*d,pz=Math.sin(a)*d,rot=r()*6.3,w=.1+r()*.07,l=.15+r()*.08;
    const py=(terrainBased?gy(x+px,z+pz)-y:.1)+.04+r()*.012;
    const q=[[-w,-l],[w,-l],[w,l],[-w,l]];
    c.set(PETALS[i%PETALS.length]);
    q.forEach(([qx,qz],k)=>{pos.set([px+qx*Math.cos(rot)-qz*Math.sin(rot),py,pz+qx*Math.sin(rot)+qz*Math.cos(rot)],(i*4+k)*3);col.set([c.r,c.g,c.b],(i*4+k)*3)});
    idx.push(i*4,i*4+2,i*4+1,i*4,i*4+3,i*4+2);   // counter-clockwise seen from above, so the front face points up
  }
  // petals lie flat, so every normal points straight up (without normals they render black)
  const nrm=new Float32Array(n*12);for(let i=0;i<n*4;i++)nrm[i*3+1]=1;
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));pg.setAttribute('normal',new THREE.BufferAttribute(nrm,3));pg.setAttribute('color',new THREE.BufferAttribute(col,3));pg.setIndex(idx);
  // added to the scene unrotated: petal heights were sampled at world offsets, not in the tree's rotated frame
  scene.add(mesh(pg,petalMat,x,y,z,false));
}
// trees placed around each island's outline (skipping paths), plus one on the sky garden
{
  const spots: number[][]=[],M08=main(0,8);
  const ring=(I,list)=>list.forEach(([th,t])=>{const r=islandR(I,th)*t;spots.push([I.cx+Math.cos(th)*r,I.cz+Math.sin(th)*r])});
  ring(ISLANDS[0],[[-2.8,.7],[-1.9,.72],[-1.15,.7],[-.45,.72],[1.0,.7],[1.45,.62],[1.95,.68],[2.85,.7],[2.4,.45],[-.2,.35],[-2.5,.5],[.9,.4],
    [-2.2,.88],[.3,.78],[2.1,.82],[-.8,.5],[1.7,.45],[-1.5,.42]]);   // the first twelve are the original spots; the rest fill the larger island
  ring(ISLANDS[1],[[0,.9],[1.57,.88],[-1.57,.88]]);
  let n=3;for(const[x,z]of spots){if(pathDist(x,z)<2.2||Math.hypot(x-PILLAR_XZ[0],z-PILLAR_XZ[1])<3.5||Math.hypot(x-M08[0],z-M08[1])<3.5)continue;tree(x,z,gy(x,z)-.1,n++)}
  {const[gx,gz]=garden(-46,5);tree(gx,gz,10.5,40)}      // on the sky garden
}
