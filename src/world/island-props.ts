import * as THREE from 'three';
import { scatter } from '../render/scatter';
import { ISLANDS, islandR, islandT, pathDist, terrainH } from './terrain';
import { PYRAMID_XZ } from './layout';

{
  let seed=99;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const pick=(n,ok)=>{const out: number[][]=[];for(let k=0;k<n*8&&out.length<n;k++){const I=ISLANDS[r()<.8?0:1],a=r()*6.283,d=Math.sqrt(r())*islandR(I,a)*1.05,x=I.cx+Math.cos(a)*d,z=I.cz+Math.sin(a)*d,h=terrainH(x,z);if(ok(x,z,h))out.push([x,h,z])}return out};
  const inPyr=(x,z)=>Math.abs(x-PYRAMID_XZ[0])<10.5&&Math.abs(z-PYRAMID_XZ[1])<10.5;
  // the main island is ~2x the area, so draw ~1.5x as many props (80% of them land there)
  // grass tufts, wildflowers (cempasúchil orange, pink, white), path pebbles, beach rocks and shells
  scatter(new THREE.ConeGeometry(.12,.5,4),pick(390,(x,z,h)=>islandT(x,z)<.86&&pathDist(x,z)>1.6&&!inPyr(x,z)).map(([x,y,z])=>[x,y+.18,z,.8+r()*.8,r()*6]),[0x5ea844,0x6fbd4c,0x4f9a3c,0x86c95a]);
  scatter(new THREE.SphereGeometry(.16,6,4),pick(255,(x,z,h)=>islandT(x,z)<.84&&pathDist(x,z)>1.8&&!inPyr(x,z)).map(([x,y,z])=>[x,y+.28,z,.8+r()*.6]),[0xff9f1c,0xffb703,0xff5d8f,0xffffff,0xff7f50],{emissive:0x221100});
  scatter(new THREE.DodecahedronGeometry(.18,0),pick(900,(x,z,h)=>h>-.2&&pathDist(x,z)>1.1&&pathDist(x,z)<1.6).slice(0,210).map(([x,y,z])=>[x,y+.04,z,.6+r()*.9,r()*6,.55]),[0x9a948a,0xb5ae9f,0x7f7a70]);
  scatter(new THREE.DodecahedronGeometry(.5,0),pick(750,(x,z,h)=>{const t=islandT(x,z);return t>.95&&t<1.09}).slice(0,60).map(([x,y,z])=>[x,y+.1,z,.6+r()*1.2,r()*6,.6]),[0x8f8a80,0xa39d90,0x7b766b],{flatShading:true});
  scatter(new THREE.SphereGeometry(.14,8,6,0,Math.PI*2,0,Math.PI/2),pick(750,(x,z,h)=>{const t=islandT(x,z);return t>.96&&t<1.05}).slice(0,55).map(([x,y,z])=>[x,y,z,.8+r()*.6,r()*6,.6]),[0xfff1e0,0xffd6e6,0xf4c27a]);
}
