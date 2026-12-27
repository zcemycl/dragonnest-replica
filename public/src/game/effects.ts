import { HIT_EFFECTS } from "@/constants";
import type { HitEffect, Throw } from "@/types";

/** The effect of a blow made with these speeds: a hard shove blows away, a lift floats, the rest staggers. */
export const effectOf = (launch: number, push: number): HitEffect =>
  push >= 8 ? "blow" : launch > 2 ? "float" : "stagger";

/** A blow as the game makes it: its effect's push, and its own lift when that is higher. */
export function throwOf(launch: number, push: number): Throw {
  const { made } = HIT_EFFECTS[effectOf(launch, push)];
  return { ...made, launch: Math.max(made.launch, launch) };
}
