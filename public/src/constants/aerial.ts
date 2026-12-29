import type { StepKind } from "@/types";
import { ARCHER_MOVES } from "./hits";

/** The skills made as air attacks, by move key: one used up in the air stays there, and does not come down to strike. */
export const MADE_AERIAL: Record<string, boolean> = {
  [ARCHER_MOVES.whirl]: true,
};
/** Skill steps that take the hero along a height of their own, or are no attack to hold up there: no aerial switch. */
export const OWN_PATH_STEPS: readonly StepKind[] = [
  "rain",
  "dive",
  "soar",
  "flipkick",
  "charge",
  "leap",
  "sniper",
  "ward",
  "beacon",
  "guard",
  "kick",
];

/** What pulls a hero down, m/s². */
export const GRAVITY = 24;
