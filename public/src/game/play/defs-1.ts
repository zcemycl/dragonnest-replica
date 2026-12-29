import type { Grip } from "../carried";
import * as THREE from "three";
import type { Step, StepKind, Tint } from "../types";
import { GOBLIN_MODEL, OX_MODEL, PIG_MODEL, type FoeKind } from "../models";
import { Foe } from "../foe";
import {
  SNIPER,
  AIR_RAIN,
  WHIRL_DASH,
  EAGLE_DIVE,
  RISING_SPIN,
  AIR_SNIPE,
  ARROW_SHOWER,
  FLIP_KICK,
} from "@/constants";
import type { Hit, HitType, Throw } from "@/types";
import { MoveClock } from "../move-clock";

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

export const POP = {
  steel: ["#d6dbe6", "#20242e"],
  amber: ["#ffa53a", "#4a1800"],
  gold: ["#ffe066", "#4a3000"],
} as const;

export const LAND = { cone: 0.8, crowd: 3.4 };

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

export const FOE_MODEL: Record<FoeKind, string> = {
  grunt: GOBLIN_MODEL,
  thrower: GOBLIN_MODEL,
  brute: PIG_MODEL,
  boss: OX_MODEL,
};

export const WAIT_MODEL = 20000;

export const HERO_HP = 1000;

export const WAVE_HEAL = 180;

export const HP_REGEN = 3;

export const WAVES: FoeKind[][] = [
  Array(9).fill("grunt"),
  [...Array(10).fill("grunt"), "thrower", "thrower", "thrower"],
  [...Array(7).fill("grunt"), "thrower", "thrower", "brute", "brute"],
  ["boss", ...Array(5).fill("grunt")],
];

export function airSnipeHeight(f: number, from = 0) {
  const { off, top, fall, touch, up, sink } = AIR_SNIPE,
    peak = Math.max(up, from); // from: how high she already is, out of a handspring
  if (f >= touch) return 0;
  if (f <= off) return from;
  if (f <= top)
    return from + (peak - from) * (1 - (1 - (f - off) / (top - off)) ** 2.2);
  if (f <= fall) return peak - sink * ((f - top) / (fall - top)) ** 2;
  return (peak - sink) * (1 - ((f - fall) / (touch - fall)) ** 2);
}

export function airRainHeight(f: number, from = 0) {
  const { off, top, end, touch, up, sink } = AIR_RAIN;
  if (f >= touch) return 0;
  if (f <= top) {
    // from: how high she already is, when called in a jump
    const x = Math.max(0, (f - off) / (top - off));
    return from + (up - from) * (1 - (1 - x) ** 2.2);
  }
  if (f <= end) return up - sink * ((f - top) / (end - top)) ** 2;
  return (up - sink) * (1 - ((f - end) / (touch - end)) ** 2);
}

export const LOCK: Record<StepKind, (s: Step) => number> = {
  spin: (s) => (s.n ?? 1) * 0.13 + 0.12,
  charge: (s) => (s.dur ? s.dur + 0.45 : 0.38),
  leap: () => 0.88,
  waves: (s) => (s.n ?? 1) * 0.17 + 0.18,
  beam: (s) => (s.dur ?? 1) + 0.15,
  meteor: () => 0.6,
  nova: () => 0.5,
  sanctum: () => 0.5,
  channel: (s) => (s.dur ?? 3) + 0.3,
  beacon: () => 0.75,
  ward: () => 0.75,
  guard: () => 0.15,
  sniper: () => SNIPER.plant,
  rain: () => AIR_RAIN.dur - 0.05, // the clip starts with the lead-in
  shower: () => ARROW_SHOWER.dur - 0.05,
  drill: () => WHIRL_DASH.spring + WHIRL_DASH.drill + WHIRL_DASH.land - 0.05,
  soar: () => {
    const { crouch, turns, turn, fall, land } = RISING_SPIN;
    return crouch + turns * turn + fall + land - 0.05;
  },
  flipkick: () => FLIP_KICK.path[FLIP_KICK.path.length - 1]!.t - 0.05,
  dive: () => {
    const { spin, drop, plant, flip, stand } = EAGLE_DIVE;
    return spin + drop + plant + flip + stand - 0.05;
  },
  vortex: () => 0.55,
  volley: (s) => 0.25 + (s.n ?? 1) * 0.035,
  roller: () => 0.5,
  flurry: (s) => (s.n ?? 1) * 0.115 + 0.15,
  pillars: () => 0.55,
  tornado: () => 0.55,
  finisher: () => 1.7,
  blow: () => 0.62,
  cross: () => 0.5,
  fan: () => 0.8, // to the end of its 50-frame clip
  explode: () => 0.8, // to the end of its 46-frame clip
};

export const CHANNEL_HOLD = 1,
  CHANNEL_END = 0.3;
