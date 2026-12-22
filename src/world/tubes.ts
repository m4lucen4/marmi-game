import * as THREE from 'three';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { box } from '../core/physics';
import type { Tube } from '../core/types';
import { PYRAMID_XZ } from './layout';

/* ---------- jade tubes + boss lair ---------- */

export function tube(x,y,z): Tube{
  const s=box(x,y,z,2.4,2,2.4,0x1f9f7c,0x1f9f7c,{dead:true,tube:true});s.mesh.visible=false;
  const g=new THREE.Group();g.position.set(x,y,z);
  g.add(mesh(new THREE.CylinderGeometry(1.05,1.05,1.6,20),M(0x1f9f7c,{roughness:.4}),0,.8,0));
  g.add(mesh(new THREE.CylinderGeometry(1.3,1.3,.5,20),M(0x2fd1a3,{roughness:.35}),0,1.75,0));
  g.add(mesh(new THREE.CylinderGeometry(.95,.95,.02,20),M(0x062a22,{flatShading:false}),0,2.01,0,false));
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;g.add(mesh(new THREE.BoxGeometry(.18,.5,.18),M(0xffc83d,{emissive:0x5a3a00}),Math.cos(a)*1.32,1.75,Math.sin(a)*1.32,false))}
  g.visible=false;scene.add(g);
  return{s,g,rise:0};
}
export const tubeWorld=tube(PYRAMID_XZ[0],8,PYRAMID_XZ[1]),tubeArena=tube(0,0,-272);
export function showTube(t: Tube,instant?: boolean){t.s.dead=false;t.g.visible=true;t.rise=instant?1:.001;t.g.scale.y=t.rise}
