import type { FloorDef, ShapeDef } from "./collision";
import type { Range } from "./debug";

/**
 * What a hit's shape rides on: the right hand's weapon (the mace head), the left's (the shield's face), the body, or the
 * ground where the skill lands.
 */
export type HitAnchor = "right" | "left" | "body" | "spot";

/** What a blow does to a monster: it reels on the spot, reels then floats up, or flies far back. */
export type HitEffect = "stagger" | "float" | "blow";
/** An effect with its speeds (m/s): up, and away from the hero. */
export interface Throw {
  effect: HitEffect;
  launch: number;
  push: number;
  /** It floats even a big foe, whatever its power. */
  lift?: boolean;
  /** What it leaves on the foe (DEBUFFS). */
  debuff?: DebuffId;
}

export type DebuffId = "shock" | "faint";

/** A hit that strikes again every so often for a while (s). */
export interface Tick {
  every: number;
  secs: number;
  /** It goes with what it rides; without it, it stays where it landed. */
  moves?: boolean;
}

/** What an area does to the foes standing in it: slows them, freezes them, or draws them to its middle. */
export type ZoneEffect = "slow" | "freeze" | "pull";
/** What an area looks like while it lasts, and a projectile as it flies. */
export type ZoneLook = "light" | "lightning" | "fire";
export type HitShape = ShapeDef | FloorDef;

/** What a hit is: the weapon or body itself, something that leaves him, or a spell's area. */
export type HitType = "physical" | "projectile" | "magic";
/** What a projectile strikes where it ends, laid on the ground there; with tick it stays and keeps striking. */
export interface Landing {
  shape: HitShape;
  tick?: Tick;
  inside?: ZoneEffect;
}
/** Where a projectile lands (m from him): always this far ahead, or where he aims, no nearer and no further than these. */
export type Reach = number | readonly [near: number, far: number];
/** How a projectile gets from him (or out of the sky) to where it lands; it leaves on the hit's f and lands on its to. */
export interface Flight {
  /** Its own shape strikes on the way; without it only its landing does. */
  way?: boolean;
  /** Goes through what it strikes on the way; without it the first foe stops it. */
  pierce?: boolean;
  reach: Reach;
  /** Lobbed this high (m), 0 flies straight; out of the sky, how high it starts. */
  arc: number;
  land?: Landing;
}

/** One blow of a move: when it lands (clip frames), what it does, and the shape it fills where it rides. */
export interface Hit extends Throw {
  type: HitType;
  f: number;
  /** Live until this frame, striking each foe it touches once; without it, it strikes at f alone. One that flies lands on it. */
  to?: number;
  tick?: Tick;
  dmg: number;
  /** The move's own code fires it by this name, when and where it has him; f is then only where the windows show it. */
  cue?: string;
  /** The heavy hit's sound and shake; left out, it goes by its effect and damage. */
  heavy?: boolean;
  /** 1 light, 2 hard, 3 crushing: what big foes do (see Foe.hit). 3 when left out, so an effect picked by hand always works. */
  power?: 1 | 2 | 3;
  on: HitAnchor;
  /**
   * The foes it strikes are held in front of him until this frame, then its effect lets them go; a later hit takes them
   * over. Without it they are let go at once.
   */
  carry?: number;
  shape: HitShape;
  /** A projectile that flies; without it, it fills its shape at once. */
  fly?: Flight;
  /** What a spell does to the foes in it. */
  inside?: ZoneEffect;
  look?: ZoneLook;
}

export interface HitField {
  key: "dmg" | "launch" | "push";
  label: string;
  range: Range;
  unit?: string;
}

export interface TickField {
  key: "every" | "secs";
  label: string;
  range: Range;
}

/** A kind of projectile to start from: all of its settings but frame, damage and effect. */
export interface ProjectileKind {
  name: string;
  hint: string;
  /** From what the move hits with, unless it says. */
  on?: HitAnchor;
  shape: ShapeDef;
  /** Frames in the air. */
  frames?: number;
  fly?: Flight;
  look?: ZoneLook;
}
export interface HitTypeInfo {
  name: string;
  hint: string;
  /** Its colour in the windows and in X-ray. */
  css: string;
  hex: number;
  /** Label for what it comes from, and the choices. */
  from: string;
  anchors: readonly HitAnchor[];
}
