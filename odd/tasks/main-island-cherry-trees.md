# Feature: Bigger main island + cherry trees

## Objective
Make the main island (ISLANDS[0], centre 0,0, R 25) larger so its many enemies are less crowded and moving around is easier, and turn some trees into cherry trees (cerezos).

## Problem / Why
The main island holds most enemies (frogs, beetles, wasps, porcupines) in a small area; the user finds it hard to move. Almost every world object uses hardcoded absolute coordinates, so growing the radius alone would swallow the canals and collide with the pyramid island (~10 units of canal between them).

## Approach
- Scale the main island by `MAIN_SCALE = 1.4` about (0,0): radius, bumps, hills (position and spread), paths, and every object placed on it (enemies, critters, crates, scales, trees, pillar + its sun, props, docks on its shore).
- Translate every other overworld area as a rigid block outward so canal widths stay as before: pyramid island (+x), Fisherman's Isle + Axolotl Village + anything south (−z), floating garden / sky garden (−x), canal-floor content (reef, lake sun, sealife) placed between islands repositioned consistently. Moving platforms (trajineras) follow their docks.
- One layout module (`src/world/layout.ts`) owns the scale factor and per-area offsets so the numbers live in one place.
- Cherry trees: ~1 in 3 trees (deterministic from the tree seed) use a cherry variant: rounded spreading canopy, pink blossom clusters, darker reddish bark, a few fallen petals on the ground. Same collision as current trees.

## Constraints
- Same enemy/collectible counts and the same gameplay; jumps that must be reachable (pillar, floating garden steps, pyramid) keep their heights and spacing.
- The cave/boss area (z < −150) is untouched.
- TS strict as configured; no gameplay rewrites.

## TDD
Mode: off (source: no project/session config; no test runner). Functional checks apply.

## Tasks
- [x] T1 Layout module + scale the main island terrain (radius, bumps, hills, paths)
- [x] T2 Reposition main-island content and translate the other areas
- [x] T3 Cherry tree variant and selection
- [x] T4 Checks: `npx tsc --noEmit`, `npm run build`
- [x] T5 Browser check: overview, no overlaps into canals, cherry trees visible, no console errors

## Acceptance criteria
- Main island visibly ~1.4x wider; canals between islands about as wide as before.
- Nothing floats in the air or sinks into terrain or water because of the move.
- Some trees are cherry trees.
- Typecheck, build pass; no console errors.

## Progress / Evidence
Writer run (T1-T4):
- `npx tsc --noEmit`: exit 0, no output.
- `npm run build`: passed (tsc + vite build, 630.89 kB main chunk, chunk-size warning only); dist/ deleted afterwards.
- Dev server on :5180 loads with no console errors (module evaluation only; no gameplay walk-through, that is T5).
- Headless terrain check (scratchpad chk/objs.ts, copy of terrain.ts + layout.ts): 57 land objects (enemies, critters, crates, pillar, scales, spawn, palapa, sign, plaza, lab, huts) all above terrainH 0: 0 suspicious. 25 canal objects (lake sun/scales/vent, crocs, turtle loop): 1 flagged, the first underwater scale at main(24,-12) = (33.6,-16.8), h=-1.20 for y=-3; identical to the original layout (orig h(24,-12) = -1.20), so unchanged behaviour. Croc moved from (-50,12) to (-62,12) because land reached within 9 units of it; the moved one has max terrain -6.0 within 9.
- Canal widths (waterline gap): main-pyramid 13.6 -> 13.5, main-Fisherman 14.7 -> 14.5; along x=0 13.0 -> 12.3; along z=10 17.8 -> 17.2.
- Floating garden first stone is 4.7 from the island edge along the diagonal (orig 4.7).
- Offsets: MAIN_SCALE 1.4; PYRAMID (+10, 0); SOUTH (0, -11); GARDEN (-9.5, +9.5). Playable area widened: x +-96, z -136..80 (terrain/water/caustics planes 200 wide).
- Cherry trees: isCherry(seed)=seed%3===0; 5 of 15 ring trees (main island x4, pyramid island x1) + 3 of 9 village trees; sky-garden tree stays normal.

Orchestrator (T5, built-in browser):
- Aerial view: main island visibly larger, enemies spread out, canals keep their width, docks connect to the pyramid isle and Fisherman's Isle, floating garden stones in open water; 4 cherry trees on the main island, cherry trees in the village.
- Bug found and fixed in src/world/trees.ts: fallen petals rendered black (geometry had no normals, and triangle winding faced down so DoubleSide flipped the normal). Added up-facing normals, reversed winding, and added the petal mesh to the scene unrotated (heights were sampled in world space, but the tree group is randomly rotated). Re-checked: petals render pink.
- `npx tsc --noEmit` ok, `npm run build` ok after the fix; 0 console errors.
- Not walked in-game: garden jumps, boat rides, village/cave route.

## Next step
User playtest: movement on the bigger island, floating garden jumps, boat rides.
