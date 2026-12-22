import * as THREE from 'three';
import { S } from '../core/state';
import { V, lerpAng } from '../core/util';
import { scene } from '../render/renderer';
import { mesh } from '../render/materials';
import type { BurbuState } from '../core/types';

/* bubble buddy */
export const bub=new THREE.Group(),bubEyes: THREE.Group[]=[],bubSpark=new THREE.Group();
{
  const soft=o=>new THREE.MeshStandardMaterial({flatShading:false,roughness:.25,...o});
  // two-tone shell: minty outside, a pink glow inside for an iridescent look
  bub.add(mesh(new THREE.SphereGeometry(.42,28,20),soft({color:0xbff6ff,transparent:true,opacity:.42,metalness:.25,emissive:0x2a7f8f,emissiveIntensity:.5,depthWrite:false}),0,0,0,false));
  const glow=mesh(new THREE.SphereGeometry(.3,20,14),soft({color:0xffc6e0,transparent:true,opacity:.28,emissive:0xff8fb8,emissiveIntensity:.35,depthWrite:false}),0,.06,-.04,false);bub.add(glow);
  // big sparkly eyes
  for(const s of[-1,1]){
    const e=new THREE.Group();e.position.set(s*.14,.04,.36);
    const w=mesh(new THREE.SphereGeometry(.1,16,12),soft({color:0xffffff}),0,0,0,false);w.scale.set(.9,1.15,.45);e.add(w);
    const p=mesh(new THREE.SphereGeometry(.075,16,12),soft({color:0x1b2a4a,roughness:.1}),0,-.01,.03,false);p.scale.set(.9,1.15,.5);e.add(p);
    e.add(mesh(new THREE.SphereGeometry(.028,8,6),soft({color:0xffffff,emissive:0xffffff}),-.025,.035,.07,false));
    e.add(mesh(new THREE.SphereGeometry(.014,6,4),soft({color:0xffffff,emissive:0xffffff}),.025,-.03,.07,false));
    bub.add(e);bubEyes.push(e);
  }
  // rosy cheeks and a tiny smile
  for(const s of[-1,1]){const c=mesh(new THREE.SphereGeometry(.055,12,8),soft({color:0xff7fa8,transparent:true,opacity:.75,emissive:0xff5f8f,emissiveIntensity:.3}),s*.25,-.08,.31,false);c.scale.set(1,.6,.35);bub.add(c)}
  const smile=mesh(new THREE.TorusGeometry(.045,.012,6,14,Math.PI),soft({color:0x1b2a4a}),0,-.1,.385,false);smile.rotation.z=Math.PI;bub.add(smile);
  // shine highlights
  const hl=mesh(new THREE.SphereGeometry(.08,12,8),soft({color:0xffffff,emissive:0xffffff,transparent:true,opacity:.9}),-.2,.22,.24,false);hl.scale.set(1.3,.8,.5);hl.rotation.z=.6;bub.add(hl);
  bub.add(mesh(new THREE.SphereGeometry(.03,8,6),soft({color:0xffffff,emissive:0xffffff}),-.08,.3,.26,false));
  // little bubble curl on top
  [[.02,.45,0,.07],[.09,.53,-.02,.045],[.13,.59,-.03,.028]].forEach(([x,y,z,r])=>bub.add(mesh(new THREE.SphereGeometry(r,12,8),soft({color:0xd8fbff,transparent:true,opacity:.6,emissive:0x5fbfcf,emissiveIntensity:.4,depthWrite:false}),x,y,z,false)));
  // orbiting sparkles
  for(let i=0;i<3;i++){const a=i/3*Math.PI*2;const sp=mesh(new THREE.OctahedronGeometry(.035),soft({color:0xfff6b0,emissive:0xffe14a,emissiveIntensity:.8}),Math.cos(a)*.58,Math.sin(i*2)*.1,Math.sin(a)*.58,false);bubSpark.add(sp)}
  bub.add(bubSpark);
}
scene.add(bub);
export function animBurbu(dt){
  bub.rotation.y=lerpAng(bub.rotation.y,S.yaw,Math.min(1,dt*6));
  const blink=(S.time%3.4)<.12||(S.time%7.9)<.1?.12:1;
  bubEyes.forEach(e=>e.scale.y=blink);
  bubSpark.rotation.y+=dt*1.8;bubSpark.children.forEach((s,i)=>s.scale.setScalar(.7+Math.sin(S.time*5+i*2)*.4));
}
export const B: BurbuState={state:'idle',pos:new V(0,2,8),dir:new V(),t:0,held:0};
