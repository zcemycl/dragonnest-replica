import {
  MADE_AERIAL,
  MADE_HITS,
  MADE_RHYTHM,
  MADE_RIDES,
  madeIFramesOf,
} from "@/constants";
import type { ClassId, Hit, MoveTuning } from "@/types";
import { same } from "./same";

const byFrame = (hits: readonly Hit[] | undefined) =>
  hits && [...hits].sort((a, b) => a.f - b.f);
const without = <T>(
  set: Record<string, T>,
  made: (key: string) => T | undefined,
  as: (v: T | undefined) => unknown = (v) => v,
) =>
  Object.fromEntries(
    Object.entries(set).filter(([k, v]) => !same(as(v), as(made(k)))),
  );
/** A class's settings without what has since become how the move is made, so a later change to that reaches this browser too. */
export const changesOf = <T extends MoveTuning>(t: T, id: ClassId): T => ({
  ...t,
  speed: without(t.speed, (k) => MADE_RHYTHM.speed[k] ?? 1),
  warp: without(t.warp, (k) => MADE_RHYTHM.warp[k]),
  rides: without(t.rides, (k) => MADE_RIDES[k]),
  hits: without(t.hits, (k) => MADE_HITS[k], byFrame),
  iframes: without(t.iframes, (k) => madeIFramesOf(id, k)),
  aerial: without(t.aerial, (k) => !!MADE_AERIAL[k]),
});
