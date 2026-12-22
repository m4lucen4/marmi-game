# Feature: Capture wasps, porcupines and crocodiles

## Objective
Burbu can already capture frogs (mega jump) and beetles (charge breaks crates). Let it also capture wasps, porcupines and crocodiles, each with its own ability.

## Problem / Why
Captures only work on `Enemy` (frog/beetle in src/entities/enemies.ts). Wasps and porcupines live in src/entities/critters.ts and crocodiles in src/entities/crocs.ts, each with its own data shape and AI; today Burbu pops wasps, flips porcupines and stuns crocs instead of capturing them.

## Abilities (user-approved)
- Wasp (avispa): flies while Space is held, with energy (~3 s) that recharges when touching the ground. Cannot enter water (released like other land forms).
- Porcupine (puercoespín): rolls fast as a spiky ball; touching creatures defeats them (frogs, beetles, wasps, porcupines — never the boss), and those contacts do not hurt the player while rolling. Low jump.
- Crocodile (cocodrilo): swims fast on the water surface (the only form allowed in water); slow on land; E = bite: short lunge that defeats creatures in front and stuns other crocodiles.

## Constraints
- Q releases, like today; released creature comes back stunned and resumes its AI.
- Burbu hitting a wasp/porcupine/crocodile now captures it (replaces pop/flip/stun). Update the croc hint text that says to throw Burbu to stun it.
- Hidden Axo + crown on the captured creature, consistent with frog/beetle.
- No changes to frog/beetle behavior, boss, or cave. UI strings in Spanish like the rest; code and comments in English.

## TDD
Mode: off (source: no project/session config; no test runner). Functional checks apply.

## Tasks
- [x] T1 Generalize the capture target (shared interface for Enemy, Wasp, Porcupine, Croc) and the release path
- [x] T2 Burbu hit detection captures wasps, porcupines and crocodiles
- [x] T3 Wasp form: flight with energy
- [x] T4 Porcupine form: rolling attack
- [x] T5 Crocodile form: water movement + bite
- [x] T6 Checks: `npx tsc --noEmit`, `npm run build`
- [x] T7 Browser test: capture each, use its ability, release; no console errors

## Acceptance criteria
- Each of the three creatures can be captured with Burbu, shows the crown, uses its ability, and is released with Q.
- Frog and beetle captures work exactly as before.
- Typecheck and build pass; no console errors.

## Progress / Evidence
- T1-T6 implemented by the writer (not yet browser-tested; T7 pending).
- `npx tsc --noEmit`: exit 0, no output.
- `npm run build`: built OK (only the pre-existing chunk-size warning); dist/ deleted afterwards.
- Design: `CaptiveBase` (type, crown, body, captured, stun, onRelease?) in src/core/types.ts; `Captive = Enemy | Wasp | Porcupine | Croc`; `Player.capture: Captive | null`. Each AI skips while `captured`; `release()` copies P.pos into `body.pos`, sets stun=2.5 and calls `onRelease`.
- Numbers: wasp speed 9, jump 9, flight 3 s full energy (recharge ~1 s on ground), rise ~3.5 u/s; porcupine speed 14, jump 6.5, always defeats on contact; croc land speed 3.5, water speed 11, bite = 0.3 s lunge at 16 u/s, cooldown 1.1 s, reach 2.5 + target radius, stuns other crocs 3 s.

Orchestrator T7 (built-in browser, real Burbu throws via dispatched key events):
- Porcupine: captured; crown + rolled-ball visual; touching a beetle kills it (+1 scale), hp unchanged; Q releases.
- Wasp: captured by jump + throw (wasps hover ~2.6 up, as in the original). BUG found and fixed: holding Space only slowed the fall (gravity applied before the thrust lerp, equilibrium below zero). Fix in player-controller.ts: cancel the frame's gravity while flapping, climb toward 4.5 u/s. Re-tested: climbs ~14 units over 3 s while energy drains to 0, then falls; energy pill visible.
- Crocodile: captured from the water; swims ~9 u/s; E starts the bite lunge (cooldown set). BUG found and fixed: releasing the croc hopped Axo onto its back, and the existing back-bounce rule looped forever. Fix in actions.ts: croc release slides Axo off the side with no hop. Re-tested: Axo swims after release, hp intact.
- Regression: frog capture, mega jump and release work as before.
- `npx tsc --noEmit` ok; `npm run build` ok. Only console error is from an earlier page load during the writer's HMR edits (missing export mid-edit), not from the current code.
- Not tested: bite actually defeating a creature, porcupine vs wasp/porcupine contacts, wasp forced release over water.

Follow-up (user chose to limit wasp height): WASP_CEIL=3.5 above the last ground height (P.flyBase, tracked in every form); climb speed eases to 0 near the ceiling so the wasp hovers. Browser: climbs to 3.6, hovers until energy runs out, then falls; tsc ok; no console errors.

## Next step
User playtest.
