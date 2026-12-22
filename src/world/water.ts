import * as THREE from 'three';
import { S } from '../core/state';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { ISLANDS, islandR, landAt } from './terrain';

// water
// Layered travelling waves; the same function drives the mesh, floating props and Axo's buoyancy.
export function waveH(x,z){
  return .17*Math.sin(.32*(x*.83+z*.56)-1.6*S.time)
        +.10*Math.sin(.55*(x*.2-z*.98)-2.3*S.time+1.3)
        +.05*Math.sin(1.3*(x*.7+z*.7)-3.4*S.time)
        +.025*Math.sin(2.6*(x*.95-z*.3)-4.8*S.time+2.1);
}
// Tide: a current whose strength swells and reverses every half period. Weaker in deep water.
const TIDE_PERIOD=36,TIDE_MAX=4.6;
export const tideStrength=()=>TIDE_MAX*Math.sin(S.time*2*Math.PI/TIDE_PERIOD);
export function tideAt(x,z){const s=tideStrength(),a=.6+.35*Math.sin(x*.035+z*.02);return{x:Math.cos(a)*s,z:Math.sin(a)*s}}

export const waterGeo=new THREE.PlaneGeometry(200,230,107,123);waterGeo.translate(0,25,0);
waterGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(waterGeo.attributes.position.count*3),3));
const water=new THREE.Mesh(waterGeo,new THREE.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.8,shininess:110,specular:0x9ff0ff,side:THREE.DoubleSide}));
water.rotation.x=-Math.PI/2;water.position.y=WATER_Y;scene.add(water);
export const W_DEEP=new THREE.Color(0x0d5f6e),W_MID=new THREE.Color(0x1f9fa0),W_CREST=new THREE.Color(0x7fe0d0),W_FOAM=new THREE.Color(0xf2fffb);
// drifting foam flecks that ride the current (they show which way the tide flows)
const foamTex=(()=>{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d')!;const r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,32,32);return new THREE.CanvasTexture(c)})();
export const FOAM_N=600,foamGeo=new THREE.BufferGeometry(),foamPos=new Float32Array(FOAM_N*3);
export function placeFoam(i){let x,z;do{x=Math.random()*190-95;z=Math.random()*215-130}while(landAt(x,z));foamPos[i*3]=x;foamPos[i*3+2]=z}
for(let i=0;i<FOAM_N;i++)placeFoam(i);
foamGeo.setAttribute('position',new THREE.BufferAttribute(foamPos,3));
const foam=new THREE.Points(foamGeo,new THREE.PointsMaterial({map:foamTex,size:.55,transparent:true,opacity:.75,depthWrite:false,color:0xffffff}));
foam.frustumCulled=false;scene.add(foam);
// surf lines lapping at the island shores
export const shore: THREE.Mesh[]=[],shoreMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});
// a band of surf that follows each island's real outline at the waterline
function shoreRing(I){
  const N=180,pos: number[]=[],idx: number[]=[];
  for(let k=0;k<=N;k++){const th=k/N*Math.PI*2,r=islandR(I,th);for(const t of[1.035,1.11])pos.push(Math.cos(th)*r*t,0,Math.sin(th)*r*t)}
  for(let k=0;k<N;k++){const a=k*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,shoreMat);m.position.set(I.cx,WATER_Y,I.cz);scene.add(m);shore.push(m);
}
ISLANDS.filter(I=>!I.blobs).forEach(shoreRing);
export const tideHUD={last:0};
