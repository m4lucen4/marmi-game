import * as THREE from 'three';
import { S } from '../core/state';
import { scene } from '../render/renderer';
import { M, lavaMat, lavaMats, mesh, obsidianMat } from '../render/materials';
import { box } from '../core/physics';

// lair: obsidian arena over lava
export { lavaMat, obsidianMat };
// lava flows slowly and its glow breathes
export function animateLava(dt){for(const[i,m]of lavaMats.entries()){m.map!.offset.x+=dt*.03*(i%2?1:-1);m.map!.offset.y+=dt*.045;const k=.85+.15*Math.sin(S.time*1.8+i);m.color.setRGB(1,k,k*.9)}}
// lair floor and pillars in obsidian blocks (one 16px tile per 2 units)
{const s=box(0,-6,-260,36,6,36,0x2c2433,0x4a3d52),side=obsidianMat(18,3);s.mesh.material=[side,side,obsidianMat(18,18),side,side,side]}
const LAIR_PILLAR_H=10;   // tall obsidian columns framing the King's arena
[[-10,-250],[10,-250],[-10,-270],[10,-270]].forEach(([x,z])=>{const s=box(x,0,z,2.6,LAIR_PILLAR_H,2.6,0x6a5f73,0x857a8f),side=obsidianMat(1.3,LAIR_PILLAR_H/2);s.mesh.material=[side,side,obsidianMat(1.3,1.3),side,side,side]});
{
  const lava=mesh(new THREE.PlaneGeometry(100,100),lavaMat(50,50),0,-3,-260,false);lava.rotation.x=-Math.PI/2;scene.add(lava);
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2+.2,r=34+(i%3)*7,h=10+(i%4)*7;scene.add(mesh(new THREE.ConeGeometry(h*.45,h,6),M(0x241a22),Math.cos(a)*r,h/2-3,-260+Math.sin(a)*r,false))}
  const glow=new THREE.PointLight(0xff7a3d,.8,70);glow.position.set(0,2,-260);scene.add(glow);
}
export const LAIR=new THREE.Color(0x3a1626);
