# Feature: Organic motion for Axo

## Objective
Make Axo's movement (idle, walk, run, jump, fall, land, swim, pound) read as a living axolotl instead of a blocky "Minecraft" figure.

## Problem / Why
Each leg is one rigid cylinder swung by a sine, the tail is a single rigid piece, the torso never reacts to speed, turns or slopes, and poses snap between states (`src/entities/player-controller.ts`, "axolotl animation" block).

## Scope
- Rig (`src/entities/characters.ts`): knees and a smoothly bending tail.
- New `src/entities/axo-motion.ts`: owns the whole pose of the player's Axo.
- Controller and title-screen loop call it instead of posing Axo inline.

## Constraints
- Visual only: speeds, jump heights, collisions, input timing and camera stay exactly the same. No input delay for jump anticipation.
- NPC axolotls share `makeAxo`; they must keep working and look the same at rest.
- Keep the space suit, thrusters, blink, invulnerability flicker and capture hiding.
- No new dependencies. three is 0.128 (skinned materials need `skinning: true`).
- Frame-rate independent, no per-frame allocations. Code and comments in English.

## TDD
Mode: off (source: no project/session config; no test runner). Functional checks apply.

## Tasks
- [x] T1 Rig: knees and bending tail
- [x] T2 Ground motion: idle, walk, run, turning, slopes
- [x] T3 Air motion: jump, fall, landing, pound
- [x] T4 Swim motion and blending between states
- [x] T5 Checks: `npm run typecheck`, `npm run build`
- [x] T6 Browser check of every state and of the NPCs; no console errors

## Acceptance criteria
- Legs bend at the knee, feet lift while swinging forward and stay low while pushing back.
- The tail bends along its length and trails behind turns.
- State changes blend, with no visible pops.
- Swimming is driven by a body and tail wave with the legs folded back.
- Gameplay values are unchanged; typecheck and build pass.

## Progress / Evidence
- Rig: `knees` and 5-bone skinned `tailBones` returned by `makeAxo`; the NPCs keep driving `legs` and `tail`.
- `updateAxoMotion(dt, grounded, swim)` owns the pose; `axoLand(impact)` starts the landing squash. `P.anim`, `P.squash` and `P.spin` removed.
- Browser contact sheets checked: walk, gallop, turn, jump, landing, pound, swim. NPCs and statue look right at rest.
- Tuned after viewing: stronger swim wave, landing and gallop rocking; calmer run cadence (2.7 cycles/s).
- BUG found and fixed: poses popped (up to 1.3 rad in one frame) on landing, pound and leaping out of the water, because they read vel.y directly. They now follow a smoothed copy (`airVy`, `swimVy`, `hangW`). Re-measured at dt 1/960: at most 0.14 rad per step.
- Real key input: run speed 8.5, single jump about 2.9, pound, swim, dive, leap and frog capture/release work; no console errors.
- `npm run typecheck` and `npm run build` pass.
- Known limit: planted feet slide at full speed; the legs are too short to cover 8.5 units/s.
- Not tested: phone joystick, cave and boss zones.

## Next step
User playtest.
