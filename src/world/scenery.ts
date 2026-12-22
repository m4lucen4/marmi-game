import * as THREE from 'three';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { islandAt, terrainH } from './terrain';

export const lilies: THREE.Mesh[]=[];
{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // lily pads on open water
  for(let i=0;i<40;i++){
    const a=rnd()*Math.PI*2,r=30+rnd()*38,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(terrainH(x,z)>-1.2||Math.abs(z-10)<3&&x>25&&x<58||Math.abs(x)<3&&z<-35&&z>-62)continue;
    const p=mesh(new THREE.CylinderGeometry(.7,.7,.05,10,1,false,0,5.6),M(0x4caf50),x,WATER_Y+.03,z,false);p.rotation.y=rnd()*6;scene.add(p);
    if(i%3===0){const fl=mesh(new THREE.SphereGeometry(.2,6,4),M(0xff8fb8),0,.12,0,false);p.add(fl)}
    lilies.push(p);
  }
  // water plants on lake floor
  for(let i=0;i<50;i++){
    const a=rnd()*Math.PI*2,r=30+rnd()*55,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(islandAt(x,z))continue;
    const h=1+rnd()*3;scene.add(mesh(new THREE.ConeGeometry(.2,h,4),M(0x2f8f5a),x,-6+h/2,z,false));
  }
  // clouds
  for(let i=0;i<14;i++){
    const g=new THREE.Group(),a=rnd()*6.3,r=40+rnd()*90;
    for(let k=0;k<4;k++){const s=mesh(new THREE.SphereGeometry(3+rnd()*3,8,6),M(0xffffff,{roughness:1}),k*4-6,rnd()*2,rnd()*3,false);s.scale.y=.6;g.add(s)}
    g.position.set(Math.cos(a)*r,45+rnd()*15,Math.sin(a)*r);scene.add(g);
  }
  // distant volcanoes
  [[-150,-40,50],[-120,-120,38],[120,-140,44],[160,60,30]].forEach(([x,z,h])=>{
    scene.add(mesh(new THREE.ConeGeometry(h*.9,h,8),M(0x6f8fa0),x,h/2-6,z,false));
    scene.add(mesh(new THREE.ConeGeometry(h*.27,h*.3,8),M(0xffffff),x,h*.85-6,z,false));
  });
}
