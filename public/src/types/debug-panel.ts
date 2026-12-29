import type { ButtonHTMLAttributes, PointerEvent, ReactNode } from "react";
import type { Game } from "@/game";
import type { FloorPoint, ShapeDef } from "./collision";
import type { WindowId, Move, MoveGroup, Range } from "./debug";
import type { Flight, Hit, HitShape, Landing, Reach } from "./hits";

export interface DebugPanelContextValue {
  game: Game;
}

export interface DebugWindowProps {
  id: WindowId;
  title: string;
  /** Width (px). */
  w: number;
  /** Beside the title. */
  extra?: ReactNode;
  children: ReactNode;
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
}

/** A projectile's way and what it strikes. */
export interface HitFlightProps extends HitPartProps {
  fly: Flight;
}
/** How far off a projectile lands. */
export interface HitReachProps {
  reach: Reach;
  onChange(reach: Reach): void;
}
export interface HitLandingProps {
  land: Landing;
  onChange(land: Landing): void;
}
/** One shape of a hit; null among kinds is none. */
export interface AreaPartProps {
  label: string;
  hint?: string;
  hit: Hit;
  shape: HitShape | undefined;
  kinds: readonly (readonly [string, HitShape["kind"] | null])[];
  /** What a solid starts as when there is none yet. */
  made: ShapeDef;
  onChange(shape: HitShape | undefined): void;
}

/** A hit on the timeline. */
export interface HitMarkProps {
  hit: Hit;
  i: number;
  n: number;
  /** Open for editing. */
  on: boolean;
  x(f: number): number;
  /** Its lane's middle. */
  y: number;
  grab(i: number, e: PointerEvent, end?: "f" | "to"): void;
  remove(i: number): void;
}

/** The i-frame lane: the move, its frames and the lane's top. */
export interface IFrameLaneProps extends MoveKeyProps {
  n: number;
  top: number;
}
/** A row's own buttons: show its frame, and remove it. */
export interface RowToolsProps {
  show(): void;
  /** Left out, the row cannot be removed. */
  remove?(): void;
}
/** A projectile's time in the air on the timeline. */
export interface FlightBarProps {
  /** Across the timeline: where it leaves and lands. */
  from: number;
  to: number;
  y: number;
  color: string;
  /** Strikes on its way. */
  way: boolean;
  /** Strikes an area where it lands. */
  lands: boolean;
  /** Lands after the move has ended. */
  past: boolean;
  onPointerDown(e: PointerEvent): void;
}

/** One group of a hit's settings. */
export interface HitPartProps extends HitRowProps {
  /** Frames in the move. */
  n: number;
  edit(patch: Partial<Hit>): void;
}

export interface ChoiceProps<T> {
  label: string;
  value: T;
  options: readonly (readonly [string, T])[];
  /** What the choice means. */
  hint?: string;
  onChange(v: T): void;
}

/** The drawing pad's view (m): how wide and tall, and how far ahead of what the outline is laid from its top is. */
export interface PadView {
  span: number;
  top: number;
}

export interface FloorPadProps {
  points: readonly FloorPoint[];
  /** Where he stands from what the outline is laid from: [right, ahead] (m). */
  him: FloorPoint;
  onChange(points: readonly FloorPoint[]): void;
}

export interface SectionProps {
  label: string;
  /** A button at the right of the label. */
  action?: ReactNode;
  children: ReactNode;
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

export interface SetButtonProps {
  /** What is set. */
  name: string;
  /** It differs from what the fight plays. */
  dirty: boolean;
  /** Hands it to the fight. */
  commit(): void;
}

export interface MoveChipProps {
  move: Move;
}

export interface MoveTabProps {
  group: MoveGroup;
}

export interface TransportProps extends MoveKeyProps {
  /** More buttons, before Stop. */
  children?: ReactNode;
}

export interface PhaseStripProps {
  moveKey: string;
  n: number;
  x(f: number): number;
  /** Where the strip starts (viewBox y); it runs to the bottom. */
  top: number;
}

export interface GraphBackdropProps {
  moveKey: string;
  n: number;
  x(f: number): number;
  y(v: number): number;
}
