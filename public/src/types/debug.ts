import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { FoeKind, Game } from "@/game";

/** A move's speed along its length: [clip frame at 30 fps, speed] points joined by straight lines. */
export interface Warp {
  points: [frame: number, speed: number][];
}

/** One blow of a move: when it lands and the area it covers in front of the hero. */
export interface Hit {
  /** Clip frame it lands on. */
  f: number;
  /** Radius (m) and how far ahead of the hero the centre is. */
  r: number;
  ahead: number;
  /** Degrees either side of facing, in total; 360 is all round. */
  arc: number;
  dmg: number;
  launch: number;
  push: number;
}

/** Speed, curve and hits per move key (a clip name, or "clip@Skill name"). */
export interface Rhythm {
  speed: Record<string, number>;
  warp: Record<string, Warp>;
  hits: Record<string, Hit[]>;
}

/** The panel edits the draft (the top-level Rhythm); Set copies a move into `live`, which the fight plays. */
export interface DebugState extends Rhythm {
  live: Rhythm;
  open: boolean;
  xray: boolean;
  brightness: number;
  monstersMove: boolean;
  /** The hero model's clips and their lengths (s). */
  clips: string[];
  lengths: Record<string, number>;
  /** The move playing on the hero and how far through its clip it is (0-1). */
  current: string;
  at: number;
  paused: boolean;
}

export type PersistedDebug = Pick<
  DebugState,
  "speed" | "warp" | "hits" | "live" | "brightness"
>;

/** How a rhythm re-times a move, by key. */
export interface Tempo {
  /** Played length over made length. */
  stretch(key: string): number;
  /** Playing progress (0-1) to the point in the clip (0-1). */
  frac(key: string, k: number): number;
  /** The reverse of frac. */
  inv(key: string, frac: number): number;
  /** Loop playback rate where the clip is at frac. */
  rate(key: string, frac: number): number;
}

/** [steps from, to (clip fractions), speed] */
export type Steps = readonly (readonly [number, number, number])[];

export type Move = readonly [name: string, key: string];
export type MoveGroup = readonly [group: string, moves: readonly Move[]];
export type Monster = readonly [name: string, kind: FoeKind];

export interface HitField {
  key: Exclude<keyof Hit, "f">;
  label: string;
  range: Range;
  unit?: string;
}

export interface Phases {
  cuts: number[];
  names: string[];
}

export interface XrayBody {
  pos: { x: number; y: number; z: number };
  r: number;
  color: number;
}

export interface DebugPanelContextValue {
  game: Game;
  pick: Move | null;
  /** The move category shown. */
  tab: string;
  setTab(tab: string): void;
  choose(move: Move): void;
  /** Close the editor; set: hand the move to the fight first. */
  close(set: boolean): void;
}

export interface Range {
  min: number;
  max: number;
  step: number;
}

export interface SpeedSliderProps {
  label: ReactNode;
  value: number;
  range: Range;
  onChange(v: number): void;
}

export interface NumSliderProps extends Range {
  label: string;
  value: number;
  unit?: string;
  onChange(v: number): void;
}

/** For panel parts that edit the picked move. */
export interface MoveKeyProps {
  moveKey: string;
}

export interface HitRowProps extends MoveKeyProps {
  index: number;
  hit: Hit;
  open: boolean;
  onToggle(): void;
}

export interface DebugPanelProps {
  game: Game;
}

export interface DebugPanelProviderProps {
  game: Game;
  children: ReactNode;
}

export interface PanelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export interface MoveChipProps {
  move: Move;
}

export interface MoveTabProps {
  group: MoveGroup;
}

export interface GraphBackdropProps {
  moveKey: string;
  n: number;
  x(f: number): number;
  y(v: number): number;
}
