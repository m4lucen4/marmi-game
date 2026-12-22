import type { Enemy, Particle, Scale, Sun, Warp, Zone } from './types';
/* Shared mutable game state. ES module bindings are read-only for importers, so every
   top-level `let` of the original script that was reassigned from several modules lives here. */
export const S = {
  AC: null as AudioContext | null,
  zone: 'world' as Zone,
  bossBeaten: false,
  warp: null as Warp | null,
  heartOn: false,
  toastT: 0,
  pressed: {} as Record<string, boolean>,
  yaw: 0,
  pitch: .38,
  camDist: 10,
  running: false,
  time: 0,
  shake: 0,
  started: 0,
  won: false,
  gameOver: false,
  finished: 0,   // performance.now() when the King fell; 0 while the run is still going
  last: performance.now(),
};

/* ---------- enemies ---------- */
export const enemies: Enemy[]=[];

/* ---------- collectibles ---------- */
export const scales: Scale[]=[],suns: Sun[]=[],parts: Particle[]=[];
