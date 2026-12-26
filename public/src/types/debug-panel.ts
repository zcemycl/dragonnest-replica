import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Game } from "@/game";
import type { HitEffect, Hit, WindowId, Move, MoveGroup, Range } from "./debug";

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

export interface EffectPickerProps {
  /** null: as the move was made. */
  value: HitEffect | null;
  onChange(v: HitEffect): void;
  /** Offers "As made" too. */
  onReset?(): void;
}

export interface HitRowProps extends MoveKeyProps {
  index: number;
  hit: Hit;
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
