import * as THREE from 'three';
import { V } from './util';
import { WATER_Y } from './constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { TERRAIN, terrainH } from '../world/terrain';
import type { Body, Mover, Solid, SolidOpts } from './types';
import { WORLD_X, WORLD_Z_MIN, WORLD_Z_MAX } from '../world/layout';

/* ---------- solids ---------- */
export const solids: Solid[]=[],movers: Mover[]=[];
export function box(x,y,z,w,h,d,col,top,o: SolidOpts={}){
  const side=o.mat||M(col),t=o.mat||(top?M(top):side);
  const m=mesh(new THREE.BoxGeometry(w,h,d),[side,side,t,side,side,side],x,y+h/2,z);
  scene.add(m);
  const s: Solid={min:new V(x-w/2,y,z-d/2),max:new V(x+w/2,y+h,z+d/2),mesh:m,...o};
  solids.push(s);return s;
}
export function mover(s: Solid,axis: 'x'|'y'|'z',amp,speed,phase=0){s.move={axis,amp,speed,phase,base:s.mesh.position.clone()};s.delta=new V();movers.push(s as Mover);return s}
const hits=(b: Body,s: Solid)=>!s.dead&&b.pos.x+b.r>s.min.x&&b.pos.x-b.r<s.max.x&&b.pos.y+b.h>s.min.y&&b.pos.y<s.max.y&&b.pos.z+b.r>s.min.z&&b.pos.z-b.r<s.max.z;
export function moveBody(b: Body,dt: number){
  b.onGround=false;b.ground=null;b.hitWall=null;b.hitHead=null;
  const py=b.pos.y;b.pos.y+=b.vel.y*dt;
  for(const s of solids){
    if(!hits(b,s))continue;
    if(py>=s.max.y-.35&&b.vel.y<=.01){b.pos.y=s.max.y;b.vel.y=0;b.onGround=true;b.ground=s}
    else if(b.vel.y>0&&py+b.h<=s.min.y+.35){b.pos.y=s.min.y-b.h;b.vel.y=0;b.hitHead=s}
    else if(b.pos.y+b.h/2>(s.min.y+s.max.y)/2){b.pos.y=s.max.y;b.vel.y=Math.max(0,b.vel.y);b.onGround=true;b.ground=s}
    else{b.pos.y=s.min.y-b.h;b.vel.y=Math.min(0,b.vel.y)}
  }
  for(const ax of['x','z']){
    b.pos[ax]+=b.vel[ax]*dt;
    for(const s of solids){
      if(!hits(b,s))continue;
      if(s.max.y-b.pos.y<=.36){b.pos.y=s.max.y;b.onGround=true;b.ground=s;continue}
      const c=(s.min[ax]+s.max[ax])/2;
      b.pos[ax]=b.pos[ax]<c?s.min[ax]-b.r-.001:s.max[ax]+b.r+.001;
      b.vel[ax]=0;b.hitWall=s;
    }
  }
  if(b.pos.z<-150&&b.pos.z>-215){b.pos.x=Math.max(-15.9,Math.min(15.9,b.pos.x));b.pos.z=Math.max(-209.9,Math.min(-158.6,b.pos.z))}
  else if(b.pos.z<-150){b.pos.x=Math.max(-40,Math.min(40,b.pos.x));b.pos.z=Math.max(-300,Math.min(-220,b.pos.z))}
  else{b.pos.x=Math.max(-WORLD_X,Math.min(WORLD_X,b.pos.x));b.pos.z=Math.max(WORLD_Z_MIN,Math.min(WORLD_Z_MAX,b.pos.z))}
  // walk on the island heightfield: push up out of the ground, and stick to slopes when walking downhill
  const th=terrainH(b.pos.x,b.pos.z);
  if(b.pos.y<th){b.pos.y=th;if(b.vel.y<0)b.vel.y=0;b.onGround=true;if(!b.ground)b.ground=TERRAIN}
  else if(b.wasGround&&!b.onGround&&b.vel.y<=0&&b.pos.y-th<.35){b.pos.y=th;b.vel.y=0;b.onGround=true;b.ground=TERRAIN}
  b.wasGround=b.onGround;
}
export function groundBelow(x,z,y){
  const th=terrainH(x,z);if(th>WATER_Y+.05&&th<=y+.4&&th>=y-1.2)return true;
  for(const s of solids){if(s.dead)continue;if(x>s.min.x&&x<s.max.x&&z>s.min.z&&z<s.max.z&&s.max.y<=y+.4&&s.max.y>=y-1.2)return true}
  return false;
}
