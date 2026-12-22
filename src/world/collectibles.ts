import * as THREE from 'three';
import { scales, suns } from '../core/state';
import { V } from '../core/util';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { gy } from './terrain';
import { makeSun } from '../entities/characters';

const scaleGeo=new THREE.CylinderGeometry(.32,.32,.08,14),scaleMat=M(0xffcc33,{emissive:0x664400,metalness:.5,roughness:.35});
export function scale(x,y,z){const m=mesh(scaleGeo,scaleMat,x,y,z,false);m.rotation.x=Math.PI/2;scene.add(m);scales.push({m,taken:false,spin:Math.random()*6})}
export const sg=(x,z)=>scale(x,gy(x,z)+.8,z);                    // scale resting on the terrain
export function sun(id,name,x,y,z,hidden=false){
  const m=makeSun();m.position.set(x,y,z);scene.add(m);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,70,10,1,true),new THREE.MeshBasicMaterial({color:0x5fffd0,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  beam.position.set(x,y+35,z);scene.add(beam);
  const s={id,name,m,beam,base:new V(x,y,z),taken:false,hidden};m.visible=beam.visible=!hidden;suns.push(s);return s;
}
