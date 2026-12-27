import type { WindowId, WindowPos } from "@/types";

/** The hit timeline, in the speed graph's units: its height, where its lanes start, and how tall each is: one per type, then i-frames. */
export const TIMELINE = { h: 119, top: 14, lane: 21 } as const;

export const XRAY_COLORS = {
  /** A body a blow landed on. */
  struck: 0xff3b3b,
  hero: 0x5cff7a,
  foe: 0xff8a30,
  foeBlow: 0xff3a8a,
  solid: 0x7a9cff,
  shot: 0xfff060,
  /** The shape open in the Collision window. */
  focus: 0xffffff,
} as const;

/** Each window's width (px) and first place; x below 0 counts from the right edge; under: the window it stacks on. */
export const WINDOWS: Record<
  WindowId,
  WindowPos & { w: number; under?: WindowId }
> = {
  moves: { x: 16, y: 16, w: 380, shut: false },
  rhythm: { x: 16, y: null, w: 400, shut: false, under: "moves" },
  collide: { x: -16, y: 16, w: 360, shut: false },
};
export const WINDOW_MARGIN = 8;
