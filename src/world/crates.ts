import { stoneMat, woodMat } from '../render/textures';
import { gy } from './terrain';
import { main, pyr, garden } from './layout';
import { box } from '../core/physics';
import type { Solid } from '../core/types';

// crates
const crates: Solid[]=[];
function crate(x,y,z,kind='wood',content='scales',size=1.2){const s=box(x,y,z,size,size,size,0,0,{mat:kind==='wood'?woodMat:stoneMat,crate:kind,content});crates.push(s);return s}
// the little stack keeps its shape; only its anchor moves with the main island
{const[bx,bz]=main(6.6,-4),y=gy(bx,bz);crate(bx-.6,y,bz);crate(bx+.6,y,bz);crate(bx,y+1.2,bz)}
{const[x,z]=main(-6,9);crate(x,gy(x,z)-.1,z)}
{const[x,z]=main(13,-13);crate(x,gy(x,z)-.1,z)}
{const[x,z]=garden(-30,27.5);crate(x,1.2+.8,z,'wood','scales',1)}      // rests on the first floating-garden stone
const[SCX,SCZ]=pyr(65.5,20.5);
export const stoneCrate=crate(SCX,0,SCZ,'stone','crate',1.8);
