import * as THREE from 'three';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import type { Ground } from '../core/types';
import { MAIN_SCALE as S0, PYRAMID_OFFSET as PO, SOUTH_OFFSET as SO, main, pyr, south } from './layout';

/* ---------- terrain: organic islands ---------- */
// Each island is a wobbly outline (base radius + angular bumps + harmonics) with a grassy plateau,
// hand-placed hills, a sandy beach and an underwater slope down to the canal floor (y = -6).
export const TERRAIN: Ground={terrain:true};
const sstep=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
const lerpS=(a,b,u)=>a+(b-a)*sstep(u);
export interface Island{cx:number;cz:number;R?:number;bumps?:number[][];wav?:number[][];hills:number[][];noise:number;flatRect?:number[];flat?:number[][];village?:boolean;blobs?:number[][];bb?:number[]}
// Layout: the main island is scaled by MAIN_SCALE (radius, bumps, hills' position and spread; heights stay);
// the other islands are translated by their area offset (see layout.ts).
export const ISLANDS: Island[]=[
  {cx:0,cz:0,R:25*S0,
   bumps:[[2.36,6,.45],[.43,-4,.3],[-1.2,2.5,.5],[3.3,2,.4]].map(([a,e,w])=>[a,e*S0,w]),   // [angle, extra radius, width]
   wav:[[.05,3,.4],[.035,5,1.1],[.02,9,2.3]],                       // [amplitude (fraction of R), frequency, phase]
   hills:[[-11,8,3.2,5.5],[12,-13,2.2,3.5],[7,16,1.2,3.5],[-3,-18,1.6,4.5],[-17,-2,.9,3]].map(([x,z,h,s])=>[x*S0,z*S0,h,s*S0]), // [x, z, height, spread]
   noise:1},
  {cx:55+PO.x,cz:10+PO.z,R:20,
   bumps:[[Math.PI,-3.5,.35]],
   wav:[[.04,3,.7],[.025,5,1.9],[.015,8,.3]],
   hills:[],noise:.6,flatRect:[55+PO.x,10+PO.z,11]},
  // Fisherman's Isle: the small starting island south of the main one
  {cx:0+SO.x,cz:-55+SO.z,R:10.5,
   bumps:[[Math.PI,1.5,.5],[Math.PI/2,1,.4]],
   wav:[[.06,3,1.7],[.04,5,.2]],
   hills:[[3.5+SO.x,-59+SO.z,1.1,2.6]],noise:.5},
  // Axolotl Village: an island shaped like an axolotl (seen from above, head to the east), built
  // from overlapping ellipses [x, z, radiusX, radiusZ, rotation]: body, head, tail, legs and gills
  {village:true,cx:0+SO.x,cz:-97+SO.z,hills:[],noise:.35,
   flat:[[0+SO.x,-97+SO.z,7.5],[26.4+SO.x,-97+SO.z,5.5]],          // keep the plaza and the lab level
   blobs:[[0,-92,14,6.5,0],[15.5,-92,6.6,7.3,0],[-19,-92,9,3.6,0],[-28,-92,4,2.4,0],
     [7.5,-99,2.2,4.2,.35],[7.5,-85,2.2,4.2,-.35],[-8,-99,2.2,4.2,-.35],[-8,-85,2.2,4.2,.35],
     [12.5,-83.6,1.3,3.4,.6],[16,-82.6,1.2,3.4,.05],[19.4,-83.8,1.15,3,-.45],
     [12.5,-100.4,1.3,3.4,-.6],[16,-101.4,1.2,3.4,-.05],[19.4,-100.2,1.15,3,.45]]
     // scale the whole silhouette up 1.7x around its centre, then move it with the south area
     .map(([x,z,rx,rz,r])=>[x*1.7+SO.x,-97+(z+92)*1.7+SO.z,rx*1.7,rz*1.7,r])}
];
// bounding box of each blob island, for a quick reject
for(const I of ISLANDS)if(I.blobs){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const[x,z,rx,rz]of I.blobs){const m=Math.max(rx,rz)*1.45;a=Math.min(a,x-m);b=Math.max(b,x+m);c=Math.min(c,z-m);d=Math.max(d,z+m)}I.bb=[a,b,c,d]}
export function islandR(I,th){
  let r=I.R;
  for(const[a,amp,w]of I.bumps){const d=Math.atan2(Math.sin(th-a),Math.cos(th-a));r+=amp*Math.exp(-d*d/(2*w*w))}
  for(const[amp,k,ph]of I.wav)r+=I.R*amp*Math.sin(k*th+ph);
  return r;
}
// normalised distance to an island's edge (1 = waterline), for round and blob-built islands alike
export function tOf(I,x,z){
  if(I.blobs){
    const[a,b,c,d]=I.bb;if(x<a||x>b||z<c||z>d)return 9;
    let t=9;
    for(const[bx,bz,rx,rz,rot]of I.blobs){const dx=x-bx,dz=z-bz,cs=Math.cos(rot),sn=Math.sin(rot),u=(dx*cs+dz*sn)/rx,v=(-dx*sn+dz*cs)/rz;t=Math.min(t,Math.hypot(u,v))}
    return t*(1+.035*Math.sin(x*.8)+.03*Math.sin(z*1.1));
  }
  const dx=x-I.cx,dz=z-I.cz,d=Math.hypot(dx,dz);if(d>I.R*1.8)return 9;
  return d/islandR(I,Math.atan2(dz,dx));
}
function plateau(I,x,z){
  let h=0;for(const[hx,hz,hh,s]of I.hills)h+=hh*Math.exp(-((x-hx)**2+(z-hz)**2)/(2*s*s));
  let n=I.noise*(.2*Math.sin(x*.35+z*.2)*Math.cos(z*.3-x*.15)+.1*Math.sin(x*.9+1)*Math.sin(z*.8));
  if(I.flatRect){const[fx,fz,fr]=I.flatRect;n*=sstep(Math.max(Math.abs(x-fx)-fr,Math.abs(z-fz)-fr,0)/3)}
  if(I.flat)for(const[fx,fz,fr]of I.flat)n*=sstep((Math.hypot(x-fx,z-fz)-fr)/3);
  return h+Math.max(-.1,n)+.15;
}
// how far out towards the shore a point is: 0 = island centre, 1 = waterline (smallest over all islands)
export function islandT(x,z){
  let best=9;
  for(const I of ISLANDS)best=Math.min(best,tOf(I,x,z));
  return best;
}
export function terrainH(x,z){
  if(z<-150)return -99;
  let h=-6;
  for(const I of ISLANDS){
    const t=tOf(I,x,z);if(t>=1.32)continue;
    const top=plateau(I,x,z);let v;
    if(t<.78)v=top;
    else if(t<1)v=lerpS(top,.15,(t-.78)/.22);        // plateau rolls down to the beach
    else if(t<1.12)v=lerpS(.15,-1,(t-1)/.12);        // beach into shallow water
    else v=lerpS(-1,-6,(t-1.12)/.2);                 // underwater slope to the floor
    if(v>h)h=v;
  }
  return h;
}
export const gy=terrainH;
export const islandAt=(x,z)=>terrainH(x,z)>-5.8;          // anything above the flat canal floor
export const landAt=(x,z)=>terrainH(x,z)>WATER_Y-.1;      // dry (or nearly dry) ground
// dirt paths between the landmarks
const PATHS: number[][][]=[
  // main island (scaled), except the dock end of the first path which stays on the boat lane z = 10
  [[0,8],[8,9],[15,10]].map(([x,z])=>main(x,z)).concat([[29.4,10],[34,10]]), // spawn -> boat dock
  [[0,8],[-4,2],[-8,-4],[-12,-9]].map(([x,z])=>main(x,z)),                  // spawn -> tall pillar
  [[0,8],[-3,14],[-10,19],[-17,22],[-22,23.5]].map(([x,z])=>main(x,z)),     // spawn -> floating garden
  [[0,8],[4,0],[8,-7],[12,-13]].map(([x,z])=>main(x,z)),                    // spawn -> lookout hill
  [[0,-26],[0,-20],[-2,-12],[0,-4],[0,8]].map(([x,z])=>main(x,z)),          // main island: ferry dock -> old meadow
  // pyramid island
  [[36,10],[44,10]].map(([x,z])=>pyr(x,z)),                                 // dock -> pyramid
  [[43,-2],[67,-2],[67,22],[43,22],[43,-2]].map(([x,z])=>pyr(x,z)),         // loop around the pyramid
  // Fisherman's Isle and the village
  [[-1,-51],[0,-47],[0,-43.5]].map(([x,z])=>south(x,z)),                    // start -> ferry dock
  [[-1,-51],[-5,-53],[-8.5,-55]].map(([x,z])=>south(x,z)),                  // start -> Grandpa Axolotl
  [[-1,-51],[2,-55],[3.6,-57]].map(([x,z])=>south(x,z)),                    // start -> palapa
  [[-1,-51],[0,-59],[0,-64.5]].map(([x,z])=>south(x,z)),                    // start -> village bridge
  [[0,-84],[0,-91]].map(([x,z])=>south(x,z)),[[-6,-97],[-46,-97]].map(([x,z])=>south(x,z)),[[6,-97],[24.5,-97]].map(([x,z])=>south(x,z))   // village: bridge -> plaza, west street, east street -> lab
];
export function pathDist(x,z){
  let best=1e9;
  for(const pl of PATHS)for(let i=0;i<pl.length-1;i++){
    const[ax,az]=pl[i],[bx,bz]=pl[i+1],vx=bx-ax,vz=bz-az,u=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz)));
    const d=Math.hypot(x-ax-vx*u,z-az-vz*u);if(d<best)best=d;
  }
  return best;
}
// terrain mesh with painted vertex colours: seabed, wet and dry sand, grass shades, rocky slopes, dirt paths
{
  const N=244,geo=new THREE.PlaneGeometry(200,230,N,Math.round(N*230/200)),p=(geo.translate(0,25,0),geo.attributes.position),col=new Float32Array(p.count*3),c=new THREE.Color();
  const C=h=>new THREE.Color(h);
  const SEABED=C(0x6f8f62),SEASAND=C(0xb3a27a),WET=C(0xb89c66),SAND=C(0xf0dca4),GR1=C(0x7cc05a),GR2=C(0x9bd468),GR3=C(0x4f9440),ROCK=C(0x8f8676),DIRT=C(0xc9995a),DIRT_E=C(0xa87b45);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i),h=terrainH(x,z);p.setZ(i,h);
    const nz=.5+.5*Math.sin(x*.7+Math.cos(z*.5)*2)*Math.cos(z*.6-x*.2);
    // colour by distance to the shore (t), not by height, so low flat ground is still grass
    const t=islandT(x,z);
    if(h<-1.2)c.copy(SEABED).lerp(SEASAND,nz*.75);
    else if(t>.95||h<-.2)c.copy(WET).lerp(SAND,sstep((h+.7)/.8));
    else{
      c.copy(GR1).lerp(GR2,nz*.65);
      if(h>1.3)c.lerp(GR3,Math.min(1,(h-1.3)/1.6));
      const sl=Math.hypot(terrainH(x+.5,z)-h,terrainH(x,z+.5)-h)/.5;if(sl>.55)c.lerp(ROCK,Math.min(1,(sl-.55)*1.4));
      if(t>.86)c.lerp(SAND,sstep((t-.86)/.09));                // grass gives way to the beach
    }
    const pd=pathDist(x,z);if(h>-.25&&pd<1.7)c.lerp(pd<1.15?DIRT:DIRT_E,1-sstep((pd-.95)/.75));
    col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  const t=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));
  t.rotation.x=-Math.PI/2;t.receiveShadow=true;t.castShadow=true;scene.add(t);
}
