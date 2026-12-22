import { scale, sg, sun } from './collectibles';
import { PILLAR_Y } from './landmarks';
import { BOAT_AMP, BOAT_C } from './docks';
import { main, pyr, garden, PILLAR_XZ } from './layout';

// helpers per area: positions given in the old coordinates, moved by the area's layout transform
const mg=(x,z)=>sg(...main(x,z));                                        // scale resting on the main island
const ms=(x,y,z)=>{const[a,b]=main(x,z);scale(a,y,b)};                  // scale at a fixed height over main-island coordinates
const ps=(x,y,z)=>{const[a,b]=pyr(x,z);scale(a,y,b)};
const gs=(x,y,z)=>{const[a,b]=garden(x,z);scale(a,y,b)};
for(let i=0;i<8;i++){const a=i/8*Math.PI*2;mg(Math.cos(a)*5,Math.sin(a)*5-2)}
for(let i=0;i<5;i++)mg(-4-i*2,-4-i*1.5);
for(let i=0;i<4;i++)scale(BOAT_C-BOAT_AMP+i*BOAT_AMP*2/3,1.4,10);
mg(-6,13);mg(-11,8);mg(-16,11);                            // trail over the big hill
mg(-3,-18);mg(7,16);
ps(55,2.8,1);ps(55,4.8,3.5);ps(55,6.8,6);
gs(-27,2.8,27);gs(-33,4.8,31);gs(-40,6.8,26);gs(-45,8.6,19);
ms(24,-3,-12);ms(26,-4,-17);ms(27,-5,-21);                 // underwater trail down to the lake sun
mg(9,-11);mg(11,-12);mg(13,-14.6);
{const[x,z]=pyr(55,10);sun('pyramid','Cima de la Pirámide',x,9.3,z)}
sun('pillar','El Salto de la Rana',PILLAR_XZ[0],PILLAR_Y+9.3,PILLAR_XZ[1]);
{const[x,z]=pyr(65.5,20.5);sun('crate','Caparazón Rompedor',x,1.2,z,true)}
{const[x,z]=main(28,-24);sun('lake','Fondo del Canal',x,-4.8,z)}
{const[x,z]=garden(-46,9);sun('garden','Jardín Flotante',x,12.3,z)}
