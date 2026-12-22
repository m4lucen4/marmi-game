/* Shared shapes for the game's plain-object entities. The original script was untyped; these
   interfaces describe the fields it already read and wrote (several are attached lazily, hence optional). */
import type * as THREE from 'three';

type V3 = THREE.Vector3;

export type Zone = 'world' | 'cave' | 'boss';

/** Anything a body can stand on or bump into: the terrain heightfield or a solid box. */
export interface Ground {
  terrain?: boolean;
  crate?: string;
  tube?: boolean;
  delta?: V3;
}

export interface Solid extends Ground {
  min: V3;
  max: V3;
  mesh: THREE.Mesh;
  mat?: THREE.Material;
  content?: string;
  tree?: boolean;
  dead?: boolean;
  move?: { axis: 'x' | 'y' | 'z'; amp: number; speed: number; phase: number; base: V3 };
}

/** A solid that `mover()` has set up to slide along an axis. */
export type Mover = Solid & { move: NonNullable<Solid['move']>; delta: V3 };

/** Options accepted by `box()` that are copied onto the solid. */
export type SolidOpts = Partial<Omit<Solid, 'min' | 'max' | 'mesh'>>;

export interface Body {
  pos: V3;
  vel: V3;
  r: number;
  h: number;
  onGround?: boolean;
  ground?: Ground | null;
  hitWall?: Ground | null;
  hitHead?: Ground | null;
  wasGround?: boolean;
}

/** What every creature Burbu can capture shares. The creature's own AI skips while `captured` is set
 *  (the mesh then follows the player), and `body` is where the player is placed on capture / release. */
export interface CaptiveBase {
  type: string;
  crown: THREE.Group;
  body: Body;
  captured: boolean;
  /** seconds the creature stays dazed after being released */
  stun: number;
  /** called by `release()` after the body was moved to the player: put the AI back into a sane state */
  onRelease?: () => void;
}

export interface Enemy extends CaptiveBase {
  type: 'frog' | 'beetle';
  mesh: THREE.Group;
  home: V3;
  alive: boolean;
  dir: number;
  t: number;
  respawn: number;
  hideT: number;
  temp?: boolean;
  life: number;
  gone?: boolean;
  walk?: boolean;
  croakT?: number;
  pitch?: number;
  puff?: number;
}

interface CritterBase extends CaptiveBase {
  home: V3;
  pos: V3;
  state: string;
  t: number;
  dead?: boolean;
  respawn: number;
  hideT: number;
}

export interface Wasp extends CritterBase {
  type: 'wasp';
  m: { g: THREE.Group; wings: THREE.Group[] };
  vel: V3;
  cd: number;
  ph: number;
}

export interface Porcupine extends CritterBase {
  type: 'porc';
  m: { g: THREE.Group; ball: THREE.Group; feet: THREE.Mesh[] };
  dir: number;
  roll: number;
}

export interface Croc extends CaptiveBase {
  type: 'croc';
  m: { g: THREE.Group; head: THREE.Group; jaw: THREE.Group; tail: THREE.Group[]; legs: THREE.Group[] };
  /** body.pos.x / body.pos.z are the croc's water position; y is derived from the wave height */
  hx: number;
  hz: number;
  dir: number;
  state: string;
  t: number;
  cd: number;
  ph: number;
}

/** Anything Burbu can capture; discriminate on `type`. */
export type Captive = Enemy | Wasp | Porcupine | Croc;

export interface Player extends Body {
  onGround: boolean;
  yaw: number;
  hp: number;
  scales: number;
  invuln: number;
  chain: number;
  landT: number;
  coyote: number;
  pound: null | 'hang' | 'fall';
  poundT: number;
  capture: Captive | null;
  swim: boolean;
  heartAcc: number;
  bounce: boolean;
  /** wasp flight energy, 0..1 */
  energy: number;
  /** ground height the wasp last took off from; caps how high it can fly */
  flyBase: number;
  /** crocodile bite: remaining lunge time and cooldown */
  lunge: number;
  biteCd: number;
}

export interface Collectible {
  m: THREE.Object3D;
  taken: boolean;
}

export interface Scale extends Collectible {
  spin: number;
}

export interface Sun extends Collectible {
  id: string;
  name: string;
  beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  base: V3;
  hidden: boolean;
}

export interface Particle {
  m: THREE.Mesh;
  v: V3;
  life: number;
}

export interface Tube {
  s: Solid;
  g: THREE.Group;
  rise: number;
  to?: Zone;
}

export interface Warp {
  t: number;
  to: Zone;
  from: Tube;
  done?: boolean;
}

export interface BurbuState {
  state: string;
  pos: V3;
  dir: V3;
  t: number;
  held: number;
}
