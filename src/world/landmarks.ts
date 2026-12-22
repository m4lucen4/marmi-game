import { gy } from './terrain';
import { box, mover } from '../core/physics';
import { EARTH, GRASS, STONE, STONE_T } from './palette';
import { garden, PILLAR_XZ } from './layout';

const[PX,PZ]=PILLAR_XZ;
export const PILLAR_Y=gy(PX,PZ);
box(PX,PILLAR_Y-1,PZ,3,9,3,0x9a8f84,0xb8ad9f);          // tall pillar, sunk a little into the ground
// floating garden path: the whole chain moves as one block (steps keep their spacing and heights)
const gb=(x,y,z,w,h,d)=>{const[gx,gz]=garden(x,z);return box(gx,y,gz,w,h,d,EARTH,GRASS)};
gb(-27,1.2,27,5,.8,5);
mover(gb(-33,3.2,31,5,.8,5),'x',3,.9);
gb(-40,5.2,26,5,.8,5);
mover(gb(-45,6.8,19,5,.8,5),'y',1.6,1.1);
gb(-46,9.5,9,9,1,9);
{const[gx,gz]=garden(-46,9);box(gx,10.5,gz,2.4,.6,2.4,STONE,STONE_T)}
