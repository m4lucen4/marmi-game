# Feature: Organic motion for the frogs

## Objective
Give frogs the same organic treatment as Axo (see `axo-organic-motion.md`), both wild and captured.

## Problem / Why
`makeFrog` has no limbs that can move (static blobs), wild hops only translate the model, and a captured frog glides over the ground without hopping.

## Scope
- Rig: jointed hind legs (thigh, shin, long foot), front legs, body group, eyes that blink.
- New `src/entities/frog-motion.ts`, one state per frog; shared maths moved out of `axo-motion.ts`.
- `enemies.ts` and the title-screen loop call it.

## Constraints
- Visual only: AI timing, hop velocity, captured speed 5.5, jump 25, collisions, croak audio and stun stay the same.
- Keep the frog recognisable: colours, proportions, vocal sac, crown while captured, squashed look on `kill`.
- Beetles and Axo keep behaving exactly as now.
- Poses never read `vel.y` directly (one-frame jumps cause pops); use smoothed copies.
- No new dependencies, no per-frame allocations. Code and comments in English.

## TDD
Mode: off (source: no project/session config; no test runner). Functional checks apply.

## Tasks
- [x] T1 Rig with jointed legs
- [x] T2 Wild frog: idle, crouch before the hop, leap, landing, croak, stun
- [x] T3 Captured frog: hop cycle while moving, mega jump, landing
- [x] T4 Checks: `npm run typecheck`, `npm run build`
- [x] T5 Browser check: every state, no pops, no console errors, Axo unchanged

## Acceptance criteria
- Hind legs fold in a Z at rest and extend fully at takeoff.
- A captured frog visibly hops when it moves.
- State changes blend without pops; gameplay values unchanged.

## Progress / Evidence
- Rig in `makeFrog` (`userData.rig`): thigh, shin and webbed foot; two-segment arms; eyelids. The crown hangs from the body.
- `src/entities/frog-motion.ts`: `updateFrogMotion`, `resetFrogMotion`, one state per frog. Shared maths in `src/core/motion.ts`.
- Browser contact sheets checked: crouch, leap, landing, ridden hop, mega jump, croak, stun, blink.
- Fixed after viewing: blinking squashed the eyes into floating discs; now green eyelids roll over them. Ridden hop raised to .36.
- Continuity: the largest per-step rotation shrinks with dt in every phase (release: .861 at 1/60, .108 at 1/960, .015 at 1/7680), so there are no pops.
- Real key input: ridden speed 5.5, mega jump about 10, release with Q, wild hops; Axo still runs at 8.5; no console errors.
- `npm run typecheck` and `npm run build` pass.
- Capture was triggered by calling `capture()`, not by throwing Burbu. Not tested: phone joystick, killing and respawning a frog.

## Next step
User playtest.
