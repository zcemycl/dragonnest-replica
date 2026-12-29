import * as THREE from "three";
import type { Hit, HitType, Throw } from "@/types";
import type { Grip } from "../carried";
import { Foe } from "../foe";
import { MoveClock } from "../move-clock";
import type { Tint } from "../types";

export interface Origin {
  owner: number;
  clock: MoveClock | null;
}

export interface Task extends Origin {
  t: number;
  dur: number;
  fn: (k: number, dt: number) => void;
  end?: () => void;
}

export interface Blow {
  launch?: number;
  push?: number;
  tint: Tint;
  heavy?: boolean;
  power?: 1 | 2 | 3;
  from: THREE.Vector3;
  /** Its effect; without one it follows from launch and push. */
  throw?: Throw;
  /** Foes it strikes wherever its shape is, while they are in the hero's reach. */
  follow?: ReadonlySet<Foe>;
  /** Foes it has struck already: it leaves them alone, and adds the ones it strikes. */
  seen?: Set<Foe>;
  /** Seconds its shape shows in X-ray. */
  life?: number;
  /** The kind of hit it comes from, for X-ray. */
  type?: HitType;
  /** Holds the foes it strikes (carry), leaves those held where they are (keep), or without it takes them off him. */
  grip?: "keep" | { hit: Grip; secs: number };
}

export interface Shot {
  /** How it throws what it hits, when not by launch and push alone. */
  throw?: Throw;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  r: number;
  dmg: number;
  launch: number;
  tint: Tint;
  gravity?: number;
  /** It goes through the foes it strikes; the ones it has struck. */
  pierce?: Set<Foe>;
  burst?: number;
  spin?: number;
  /** Lobbed high: it strikes nothing on the way, only where it comes down. */
  lob?: boolean;
  /** How hard it lands on a foe; left out, it goes by its launch and push. */
  power?: 1 | 2 | 3;
  /** Falling to this height, it levels off and flies on. */
  level?: number;
  hostile?: boolean;
  trail?: number;
  floor?: boolean;
  /** A hostile one: strong enough to break off his move. */
  stops?: boolean;
}

export interface Go {
  left: Hit[];
  touched: Set<Foe>;
  /** The move's own time: a projectile keeps to it, and flies on when he is cut short. */
  origin: Origin;
  /** Seconds between two of its frames. */
  span(from: number, to: number): number;
  /** A plain attack: the first foe struck draws him in after it. */
  press: boolean;
  /** A held skill was let go: its hit stops striking. */
  over?: boolean;
  /** Light on each foe struck. */
  each?: (f: Foe) => void;
}

export interface Pop {
  p: THREE.Vector3;
  t: number;
  text: string;
  crit: boolean;
  hostile: boolean;
  dx: number;
  /** Lines up from its place, clear of the numbers before it. */
  row?: number;
  color?: "steel" | "amber" | "gold";
}
