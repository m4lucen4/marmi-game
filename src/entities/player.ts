import { S } from '../core/state';
import { V } from '../core/util';
import { scene } from '../render/renderer';
import { gy } from '../world/terrain';
import { south } from '../world/layout';
import { makeAxo } from './characters';
import type { Player } from '../core/types';

/* ---------- player ---------- */
const[SPX,SPZ]=south(-1,-51);
export const SPAWN=new V(SPX,gy(SPX,SPZ),SPZ);                       // Fisherman's Isle
export const P: Player={pos:SPAWN.clone(),vel:new V(),r:.5,h:1.1,onGround:false,ground:null,yaw:0,hp:3,scales:0,invuln:0,chain:0,landT:-9,coyote:0,pound:null,poundT:0,capture:null,swim:false,heartAcc:0,bounce:false,energy:1,flyBase:0,lunge:0,biteCd:0};
// blackberry-blue Axo with golden gills, in its space-explorer suit
export const axo=makeAxo({body:0x4a5fc1,glow:0x2f45b0,light:0xa9b8f2,deep:0x2f3f94,tip:0x7088e0,gill:0xf2b62a,gillTip:0xffdc6b},{suit:true});scene.add(axo.g);
// `water` is only used by the crocodile: its speed while floating on the surface (`speed` is its slow land walk)
export const STATS: Record<'axo'|'frog'|'beetle'|'wasp'|'porc'|'croc',{speed:number;jump:number[];water?:number}>={
  axo:{speed:8.5,jump:[13,15,18]},frog:{speed:5.5,jump:[25,25,25]},beetle:{speed:12,jump:[8,8,8]},
  wasp:{speed:9,jump:[9,9,9]},porc:{speed:14,jump:[6.5,6.5,6.5]},croc:{speed:3.5,jump:[7,7,7],water:11},
};
export const WASP_FLIGHT=3;   // seconds of hovering on a full energy bar
export const WASP_CEIL=3.5;   // how far above its takeoff point a wasp can fly
export function axoFace(){
  // blink on its own rhythm; the rest of the pose belongs to axo-motion
  const blink=((S.time+1.3)%3.8)<.12||((S.time+1.3)%8.3)<.1?.12:1;
  axo.eyes.forEach(e=>e.scale.y=blink);
}
