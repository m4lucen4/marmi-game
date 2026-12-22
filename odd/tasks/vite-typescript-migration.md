# Feature: Vite + TypeScript migration

## Objective
Move "Axo y los Soles de Jade" from a single 2340-line `index.html` (three.js r128 from CDN, ~2240 lines of inline JS with global state) to a Vite + TypeScript project organized by feature, with identical gameplay and visuals.

## Problem / Why
A single HTML file cannot scale as the game grows: no modules, no types, no tooling, no tests.

## Scope
- Vite + TypeScript scaffold, three.js installed from npm.
- CSS and HTML markup extracted; JS split into ES modules by domain.
- Original file preserved at `legacy/index.original.html`.

## Constraints
- Behavior and visuals must stay identical. three.js pinned to `0.128.0` (same as the CDN build) — upgrading to a current release changes lighting/color defaults and is a separate follow-up.
- TypeScript `strict: true` with `noImplicitAny: false` as a temporary concession (recorded debt) so the untyped legacy logic compiles without an `any` spray.
- No gameplay refactors, no new features, no logic rewrites beyond what module boundaries require.

## TDD
Mode: off (source: no project/session config; no test runner exists). Ordinary functional checks apply.

## Tasks
- [x] T1 Scaffold: package.json, Vite, TypeScript, tsconfig, three@0.128.0 + @types/three matching, legacy copy of the original file
- [x] T2 Extract CSS to `src/styles/` and markup to the new `index.html`
- [x] T3 Split the inline script into feature modules under `src/` (core, render, audio, world, entities, ui) with a shared state module
- [x] T4 Checks: `npx tsc --noEmit` and `npm run build` pass
- [x] T5 Browser smoke test: game boots, start screen, play, no console errors

## Acceptance criteria
- `npm install && npm run dev` starts the game; it plays as before.
- Typecheck and production build pass.
- No console errors on boot and on starting the game.

## Progress / Evidence
T1-T4 done by the delegated writer; T5 (browser smoke test) still pending with the orchestrator.

- `npx tsc --noEmit`: exit 0, no errors (TypeScript 7.1.2, strict true, noImplicitAny false).
- `npm run build` (tsc --noEmit && vite build): passed. Vite 8.4.4, 52 modules, dist/index.html 3.44 kB, CSS 3.41 kB, JS 626.21 kB (168.37 kB gzip), only the >500 kB chunk-size warning. `dist/` removed afterwards.
- Static checks: no CDN reference in `index.html` or `src` (the CDN tag survives only in `legacy/index.original.html`); `new THREE.` count 428 in src vs 428 in the original script; THREE constants (filters, wrapping, blending, sides) 36 vs 36.
- Extra smoke (not a browser test): the production bundle evaluated in jsdom with stubbed canvas/WebGL: all modules evaluate with no exception, 5 ambient frames, Play click, then 240 gameplay frames with W + Space held: no exceptions.
- Versions: three 0.128.0 (exact), @types/three 0.128.0 (exact, was available), vite ^8.4.4, typescript ^7.1.2.
- Original preserved at `legacy/index.original.html` (copied before any change).
- Typing debt kept visible: 2 `any` (src/env.d.ts, optional `window.claude.hot` host hook), ~23 non-null assertions (10 canvas `getContext('2d')!`, others on lazily-set fields), a handful of `as` casts on object literals that gain fields later (Pyramid, Village, Lab, Boss, Enemy, Porcupine, Mover), 0 `@ts-ignore`/`@ts-nocheck`.
- Deviations from a literal copy (behaviour-neutral by inspection): shared mutable `let`s moved to `S` in `src/core/state.ts`; three forward calls (`resetBoss`, `clearCave`, `caveRespawnPoint`, used by `hurt`) go through `src/core/late.ts`; lazily-added fields given initial values so they type-check (`P.bounce=false`, `P.spin=0`, `B.held=0`, critter `respawn=0`/`hideT=0`); `String(P.scales)` and string opacities for DOM assignments; player/companion are now built before the world props (scene child order only); overlay click listeners registered before the input listeners.
- Browser checks to focus on in T5: boot with no console errors, start screen -> Play, movement/jump/pound, Burbu throw/capture, tide HUD while swimming, fisherman toast, village lab plate, tube -> cave -> boss, win screen.

- T5 (orchestrator, built-in browser, dev server on 127.0.0.1:5180 via .claude/launch.json): start screen renders, Play works, movement/triple jump/Burbu throw run, fisherman toast shows; 0 console errors before and after starting. Not exercised in-browser: cave, boss, win screen.

## Next step
User playtest of the full run (cave -> boss -> win). Follow-ups: upgrade three.js from 0.128 to current (lighting/color defaults change), pay down noImplicitAny debt, add Vitest for pure logic.
