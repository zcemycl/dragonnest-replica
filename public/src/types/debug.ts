import type { FoeKind } from "@/game";
import type { BodyDef, BodyKind, CollideTab, ShapeDef } from "./collision";

/** A move's speed along its length: [clip frame at 30 fps, speed] points joined by straight lines. */
export interface Warp {
  points: [frame: number, speed: number][];
}

/** What a hit's shape rides on: the right hand's weapon (the mace head), the left's (the shield's face), or the body. */
export type HitAnchor = "right" | "left" | "body";

/** What a blow does to a monster: it reels on the spot, reels then floats up, or flies far back. */
export type HitEffect = "stagger" | "float" | "blow";
/** An effect with its speeds (m/s): up, and away from the hero. */
export interface Throw {
  effect: HitEffect;
  launch: number;
  push: number;
}

/** One blow of a move: the clip frame it lands on, what it does, and the shape it fills where it rides. */
export interface Hit extends Throw {
  f: number;
  dmg: number;
  on: HitAnchor;
  shape: ShapeDef;
}

/** Speed and curve per move key (a clip name, or "clip@Skill name"). */
export interface Rhythm {
  speed: Record<string, number>;
  warp: Record<string, Warp>;
}

export type WindowId = "moves" | "rhythm" | "collide";
/**
 * Where a window sits (px from the top left; x below 0 counts from the right; y null: just under the window it stacks on)
 * and whether it is folded.
 */
export interface WindowPos {
  x: number;
  y: number | null;
  shut: boolean;
}

/**
 * The Rhythm window edits the draft (the top-level Rhythm), which the picked move plays; Set copies it into `live`, which
 * every move plays once none is picked.
 * Hits and bodies work at once.
 */
export interface DebugState extends Rhythm {
  live: Rhythm;
  hits: Record<string, Hit[]>;
  /** The effect chosen for a move's own damage; a move left out keeps the one it was made with. */
  effects: Record<string, HitEffect>;
  /** Bodies changed from how they were made. */
  bodies: Partial<Record<BodyKind, BodyDef>>;
  windows: Record<WindowId, WindowPos>;
  open: boolean;
  xray: boolean;
  brightness: number;
  monstersMove: boolean;
  /** The move picked in the Animations window (while one is, no other works), and its category tab. */
  pick: Move | null;
  moveTab: string;
  collideTab: CollideTab;
  /** The body shown in the Bodies tab, and the shape opened for editing ("solid", "hurt:1", "slam", "hit:0"). */
  body: BodyKind;
  focus: string | null;
  /** The hero model's clips and their lengths (s). */
  clips: string[];
  lengths: Record<string, number>;
  /** How long the game plays a move's clip before any re-timing (s), once it has played. */
  made: Record<string, number>;
  /** The move playing on the hero and how far through its clip it is (0-1). */
  current: string;
  at: number;
  paused: boolean;
}

export type PersistedDebug = Pick<
  DebugState,
  | "speed"
  | "warp"
  | "hits"
  | "effects"
  | "live"
  | "bodies"
  | "windows"
  | "brightness"
>;

/** How a rhythm re-times a move, by key; points in the clip are 0-1. */
export interface Tempo {
  /** Playing speed where the clip is at frac. */
  rate(key: string, frac: number): number;
  /** Where the clip gets to from frac after playing for d (a share of its made length). */
  after(key: string, frac: number, d: number): number;
}

/** [steps from, to (clip fractions), speed] */
export type Steps = readonly (readonly [number, number, number])[];

export type Move = readonly [name: string, key: string];
export type MoveGroup = readonly [group: string, moves: readonly Move[]];
export type Monster = readonly [name: string, kind: FoeKind];

export interface HitField {
  key: "dmg" | "launch" | "push";
  label: string;
  range: Range;
  unit?: string;
}

export interface Phases {
  cuts: number[];
  names: string[];
}

export interface Range {
  min: number;
  max: number;
  step: number;
}
