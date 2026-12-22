/* ---------- world layout: where every area sits ---------- */
// The main island is scaled up about the origin; every other overworld area is a rigid block that is
// translated outward by about the same amount, so the canals between islands keep their old width.
// Heights (y) are never scaled. This module is pure data/helpers (no imports) so terrain.ts can use it.
export const MAIN_SCALE=1.4;

// translation of each area (x, z); chosen from the actual island outlines (see the offsets check in the ODD notes)
export const PYRAMID_OFFSET={x:10,z:0};      // pyramid island, its crates, enemies and the jade tube
export const SOUTH_OFFSET={x:0,z:-11};       // Fisherman's Isle, the spawn and Axolotl Village
export const GARDEN_OFFSET={x:-9.5,z:9.5};       // floating garden stepping stones and the sky garden

type XZ=[number,number];
/** a point on (or over) the main island, scaled about the origin */
export const main=(x:number,z:number):XZ=>[x*MAIN_SCALE,z*MAIN_SCALE];
/** a point in the pyramid area */
export const pyr=(x:number,z:number):XZ=>[x+PYRAMID_OFFSET.x,z+PYRAMID_OFFSET.z];
/** a point in the south (Fisherman's Isle + village) area */
export const south=(x:number,z:number):XZ=>[x+SOUTH_OFFSET.x,z+SOUTH_OFFSET.z];
/** a point on the floating garden path */
export const garden=(x:number,z:number):XZ=>[x+GARDEN_OFFSET.x,z+GARDEN_OFFSET.z];

// landmarks that several modules need to agree on
export const PILLAR_XZ=main(-14,-12);        // tall pillar on the main island (old lookout)
export const PYRAMID_XZ=pyr(55,10);          // centre of the pyramid
export const LAB_XZ=south(26.4,-97);         // sun lab in the axolotl's head

// playable area (physics clamp, foam, crocodile limits)
export const WORLD_X=96;                     // |x| limit of the overworld
export const WORLD_Z_MIN=-136,WORLD_Z_MAX=80;
