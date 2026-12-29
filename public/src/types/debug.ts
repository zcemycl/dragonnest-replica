import type { FoeKind } from "@/game";
import type { BodyDef, BodyKind, CollideTab } from "./collision";
import type { ClassId } from "./hero";
import type { Hit, HitAnchor } from "./hits";

/** A move's speed along its length: [clip frame at 30 fps, speed] points joined by straight lines. */
export interface Warp {
  points: [frame: number, speed: number][];
}

/** Speed and curve per move key (a clip name, or "clip@Skill name"). */
export interface Rhythm {
  speed: Record<string, number>;
  warp: Record<string, Warp>;
}

/** Part of a move's clip, in frames. */
export interface Span {
  f: number;
  to: number;
}

/** What the windows change: moves' timing and hits, and bodies, each only where it differs from how it was made. */
export interface Tuning extends Rhythm {
  /** What a move hits with, for its new hits. */
  rides: Record<string, HitAnchor>;
  hits: Record<string, readonly Hit[]>;
  iframes: Record<string, readonly Span[]>;
  /** Moves set as air attacks, or as not. */
  aerial: Record<string, boolean>;
  bodies: Partial<Record<BodyKind, BodyDef>>;
}

/** What one class's moves are tuned to. */
export type MoveTuning = Omit<Tuning, "bodies">;
export interface ClassTuning extends MoveTuning {
  live: MoveTuning;
}

/** All a move's settings, nothing left out. curve: none for ×1 throughout. */
export interface MoveSetup {
  speed: number;
  curve: Warp["points"];
  hitsWith: HitAnchor;
  hits: readonly Hit[];
  iFrames: readonly Span[];
  aerial: boolean;
}
export type CopyState = "idle" | "copied" | "failed";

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
 * The windows edit the draft (the top-level Tuning): the picked move plays it, and bodies follow it while the windows are
 * open. Set copies it into `live`, which the fight plays.
 */
export interface DebugState extends Tuning {
  live: Tuning;
  /** The class whose move settings are in hand, and every other class's, put by. Bodies are everyone's. */
  classId: ClassId;
  others: Partial<Record<ClassId, ClassTuning>>;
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
  /** Where the hero stands from what the open hit is laid from ("right,ahead", m): the drawing pad follows it. */
  him: string;
}

export type PersistedDebug = Pick<
  DebugState,
  keyof Tuning | "live" | "classId" | "others" | "windows" | "brightness"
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

export interface Phases {
  cuts: number[];
  names: string[];
}

export interface Range {
  min: number;
  max: number;
  step: number;
}
