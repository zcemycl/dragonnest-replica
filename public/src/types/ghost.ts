import type { Span } from "./debug";
import type { Tint } from "./hero";

/** Afterimages left behind while an animation plays. */
export interface GhostTrail {
  /** Leave a single copy when the animation begins. */
  once?: boolean;
  /** Seconds between copies. */
  every?: number;
  /** Seconds each copy lasts. */
  life?: number;
  /** Defaults to the skill's tint, or the class's. */
  tint?: Tint;
  /** Only between these clip frames. */
  span?: Span;
  /** Only while off the floor. */
  air?: boolean;
}
