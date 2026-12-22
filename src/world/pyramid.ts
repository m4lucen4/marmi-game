import * as THREE from 'three';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { scatter } from '../render/scatter';
import { gy } from './terrain';
import { box } from '../core/physics';
import { STONE, STONE_T } from './palette';
import { PYRAMID_XZ } from './layout';

/* ---------- the pyramid ---------- */
// Four talud-tablero tiers (same collision boxes as before), a walkable grand staircase on the west
// face, painted friezes, jade medallions, feathered-serpent heads, braziers and creeping moss.
export interface Pyramid{x:number;z:number;tiers:number[][];flames:{fo:THREE.Mesh;fi:THREE.Mesh;ph:number}[];light:THREE.PointLight}
export const PYR={x:PYRAMID_XZ[0],z:PYRAMID_XZ[1],tiers:[[20,0],[15,2],[10,4],[5,6]],flames:[] as Pyramid['flames']} as Pyramid;
{
  const tex=(draw,s=128)=>{const c=document.createElement('canvas');c.width=c.height=s;draw(c.getContext('2d')!,s);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
  let seed=31;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // weathered stone blocks: 2 columns x 4 courses per tile, staggered, each block slightly different
  const blockTex=tex((g,s)=>{
    g.fillStyle='#8a6d45';g.fillRect(0,0,s,s);
    const bh=s/4,bw=s/2;
    for(let row=0;row<4;row++)for(let col=-1;col<3;col++){
      const x=col*bw+(row%2?bw/2:0),y=row*bh,l=58+r()*18;
      g.fillStyle=`hsl(36,${32+r()*12}%,${l}%)`;g.fillRect(x+2,y+2,bw-4,bh-4);
      g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+2,y+2,bw-4,3);
      g.fillStyle='rgba(60,40,20,.18)';for(let k=0;k<4;k++)g.fillRect(x+4+r()*(bw-12),y+4+r()*(bh-10),2+r()*4,2);
      if(r()<.25){g.fillStyle='rgba(80,130,60,.55)';g.beginPath();g.arc(x+r()*bw,y+bh-3,4+r()*7,0,7);g.fill()}
    }
  });
  const flagTex=tex((g,s)=>{
    g.fillStyle='#9c8058';g.fillRect(0,0,s,s);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){const l=64+r()*14;g.fillStyle=`hsl(38,${28+r()*10}%,${l}%)`;g.fillRect(i*32+2,j*32+2,28,28)}
    g.fillStyle='rgba(90,140,70,.5)';for(let k=0;k<6;k++){g.beginPath();g.arc(r()*s,r()*s,3+r()*5,0,7);g.fill()}
  });
  const stoneMatFor=(w,h)=>{const t=blockTex.clone();t.needsUpdate=true;t.repeat.set(w/2,h/2);return new THREE.MeshStandardMaterial({map:t,roughness:.95})};
  const floorMat=w=>{const t=flagTex.clone();t.needsUpdate=true;t.repeat.set(w/4,w/4);return new THREE.MeshStandardMaterial({map:t,roughness:.9})};
  const trim=M(0xe2c896),red=M(0xb5452f,{roughness:.7}),jade=M(0x1fa37f,{emissive:0x0b5a44,roughness:.35,metalness:.2}),gold=M(0xe8b830,{metalness:.4,roughness:.4,emissive:0x3a2800});
  // stairs geometry (shared with the staircase below): where the steps reach height h
  const SX0=PYR.x-11,SX1=PYR.x-2.5,stairX=h=>SX0+h/8*(SX1-SX0),SZ=1.5;
  for(const[w,y]of PYR.tiers){
    // each tier is three blocks leaving a notch on the west face for the staircase:
    // [x1,x2,z1,z2, open edges that get no protruding trim]
    const W=PYR.x-w/2,E=PYR.x+w/2,N=PYR.z-w/2,S=PYR.z+w/2,cx=Math.max(W,stairX(y+2));
    const parts: [number,number,number,number,Record<string,number>][]=[[W,E,N,PYR.z-SZ,{z2:1}],[W,E,PYR.z+SZ,S,{z1:1}],[cx,E,PYR.z-SZ,PYR.z+SZ,{x1:1,z1:1,z2:1}]];
    for(const[x1,x2,z1,z2,open]of parts){
      const pw=x2-x1,pd=z2-z1;if(pw<=.01||pd<=.01)continue;
      const s=box((x1+x2)/2,y,(z1+z2)/2,pw,2,pd,STONE,STONE_T),side=stoneMatFor(Math.max(pw,pd),2);
      s.mesh.material=[side,side,floorMat(Math.max(pw,pd)),side,side,side];
      // tablero: protruding cornice on top, painted red frieze and base molding, skipped on the notch edges
      for(const[e,hy,hh,mat,sh]of([[.18,1.84,.26,trim,true],[.04,1.3,.34,red,false],[.1,.08,.16,trim,false]] as [number,number,number,THREE.Material,boolean][])){
        const a=x1-(open.x1?0:e),b=x2+e,c=z1-(open.z1?0:e),d=z2+(open.z2?0:e);
        scene.add(mesh(new THREE.BoxGeometry(b-a,hh,d-c),mat,(a+b)/2,y+hy,(c+d)/2,sh));
      }
    }
    // jade medallions with gold rims on the three faces without stairs
    if(w>5)for(const[dx,dz,ry]of[[w/2,0,Math.PI/2],[0,w/2,0],[0,-w/2,Math.PI]]){
      for(const off of w>12?[-w/4,0,w/4]:[0]){
        const g=new THREE.Group();g.position.set(PYR.x+dx+(dz?off:0)+(dx?.05:0),y+1.3,PYR.z+dz+(dx?off:0)+(dz?Math.sign(dz)*.05:0));g.rotation.y=ry;
        const d=mesh(new THREE.CylinderGeometry(.36,.36,.14,16),jade,0,0,0,false);d.rotation.x=Math.PI/2;g.add(d);
        const rim=mesh(new THREE.TorusGeometry(.38,.05,6,20),gold,0,0,.04,false);g.add(rim);
        scene.add(g);
      }
    }
  }
  // grand staircase on the west face: 23 steps of .35 so Axo can walk straight up
  const N=23,x0=SX0,x1=SX1,rise=8/N,run=(x1-x0)/N;
  const stepSide=M(0xa98552),stepTop=M(0xdcc08c);
  for(let k=0;k<N;k++){
    const xs=x0+k*run,w=x1-xs+.01;
    const s=box(xs+w/2,0,PYR.z,w,(k+1)*rise,SZ*2,0,0);s.mesh.material=[stepSide,stepSide,stepTop,stepSide,stepSide,stepSide];
  }
  // sloped balustrades (alfardas) along both sides of the stairs
  const L=Math.hypot(x1-x0,8),ang=Math.atan2(8,x1-x0);
  for(const sz of[-1.75,1.75]){
    const b=mesh(new THREE.BoxGeometry(L,.55,.5),trim,(x0+x1)/2,4.1,PYR.z+sz);b.rotation.z=ang;scene.add(b);
  }
  // feathered serpent heads guarding the foot of the stairs
  const scale=M(0x2f8f6a,{roughness:.6}),white=M(0xfff6e0),dark=M(0x1b2a4a);
  for(const sz of[-1.75,1.75]){
    const g=new THREE.Group();g.position.set(x0-.6,gy(x0-.6,PYR.z+sz),PYR.z+sz);g.rotation.y=-Math.PI/2;
    const head=mesh(new THREE.BoxGeometry(1,.8,1.3),scale,0,.5,0);g.add(head);
    const snout=mesh(new THREE.BoxGeometry(.85,.45,.6),scale,0,.35,.85);g.add(snout);
    g.add(mesh(new THREE.BoxGeometry(.9,.12,.5),red,0,.12,.85,false));                       // open mouth
    for(const s of[-1,1]){
      g.add(mesh(new THREE.SphereGeometry(.14,10,8),white,s*.36,.75,.45,false));
      g.add(mesh(new THREE.SphereGeometry(.07,8,6),dark,s*.38,.77,.56,false));
      const fang=mesh(new THREE.ConeGeometry(.06,.25,5),white,s*.25,.18,1.05,false);fang.rotation.x=Math.PI;g.add(fang);
    }
    // feather crest
    [0xe63946,0xffc83d,0x1fa37f,0xe63946,0xffc83d].forEach((c,i)=>{const f=mesh(new THREE.ConeGeometry(.1,.7,5),M(c),(i-2)*.2,1.1,-.2-Math.abs(i-2)*.08,false);f.rotation.x=-.5;f.rotation.z=(i-2)*-.25;g.add(f)});
    scene.add(g);
  }
  // braziers with flickering fire on the summit corners and at the foot of the stairs
  const bowlMat=M(0x4a3b33),flameO=new THREE.MeshBasicMaterial({color:0xff7a1f,transparent:true,opacity:.9}),flameI=new THREE.MeshBasicMaterial({color:0xffe14a});
  const brazier=(x,y,z)=>{
    const g=new THREE.Group();g.position.set(x,y,z);
    g.add(mesh(new THREE.CylinderGeometry(.12,.18,.6,8),bowlMat,0,.3,0));
    g.add(mesh(new THREE.CylinderGeometry(.38,.2,.3,10),bowlMat,0,.72,0));
    const fo=mesh(new THREE.ConeGeometry(.26,.7,8),flameO,0,1.15,0,false),fi=mesh(new THREE.ConeGeometry(.14,.45,8),flameI,0,1.05,0,false);
    g.add(fo,fi);scene.add(g);PYR.flames.push({fo,fi,ph:r()*6});
  };
  for(const dx of[-2.05,2.05])for(const dz of[-2.05,2.05])brazier(PYR.x+dx,8,PYR.z+dz);
  for(const sz of[-2.9,2.9])brazier(x0-1.6,gy(x0-1.6,PYR.z+sz),PYR.z+sz);
  PYR.light=new THREE.PointLight(0xff9a3d,.9,16);PYR.light.position.set(PYR.x,9.5,PYR.z);scene.add(PYR.light);
  // moss on the tier ledges and vines hanging down the walls
  const moss: number[][]=[];
  for(let i=0;i<3;i++){const[wo,y]=PYR.tiers[i],wi=PYR.tiers[i+1][0];
    for(let k=0;k<26;k++){
      const a=r()*Math.PI*2,t=wi/2+.4+r()*(wo-wi)/2*.8;let x=Math.cos(a),z=Math.sin(a);const m=Math.max(Math.abs(x),Math.abs(z));x=PYR.x+x/m*t;z=PYR.z+z/m*t;
      if(x<PYR.x&&Math.abs(z-PYR.z)<2.3)continue;
      moss.push([x,y+2.02,z,.5+r()*.6,r()*6,.25]);
    }}
  scatter(new THREE.SphereGeometry(.5,8,6),moss,[0x5d9e48,0x4f8f3c,0x6fae52]);
  const vines: number[][]=[];
  for(const[w,y]of PYR.tiers)for(let k=0;k<5;k++){
    const face=Math.floor(r()*3),along=(r()-.5)*w*.8,len=.8+r()*1.1;
    const[x,z]=face===0?[PYR.x+w/2+.06,PYR.z+along]:face===1?[PYR.x+along,PYR.z+w/2+.06]:[PYR.x+along,PYR.z-w/2-.06];
    vines.push([x,y+2-len/2,z,1,face===0?Math.PI/2:0,len/.2]);
  }
  scatter(new THREE.BoxGeometry(.18,.2,.06),vines,[0x3f8a3a,0x4f9a3c]);
}
