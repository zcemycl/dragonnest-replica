import {
  ANCHOR_SHAPES,
  DEFAULT_RIDE,
  MADE_HITS,
  MADE_RIDES,
  NEW_HIT,
} from "@/constants";
import type {
  Hit,
  HitAnchor,
  HitType,
  ProjectileKind,
  ShapeDef,
} from "@/types";
import { clipFrames } from "./debug";
import { debug, put } from "./debug-store";
import { asType, projectile, startAs } from "./hit-kinds";
import { same } from "./same";

const NONE: readonly Hit[] = [];
/** The blows a move is made with. */
export const madeHits = (key: string) => MADE_HITS[key] ?? NONE;
/** The move's hits in the Collision window: its draft, or as made. */
export const hitsOf = (key: string) => debug.get().hits[key] ?? madeHits(key);
/** The hits a move lands with, in every mode: what is set, or as made; the move picked in debug mode, its draft. */
export const hitsInPlay = (key: string) =>
  debug.get().pick?.[1] === key
    ? hitsOf(key)
    : (debug.get().live.hits[key] ?? madeHits(key));

/** The blow a move's own code fires by this name, as set or as made. */
export const cueHit = (key: string, cue: string) => {
  const by = (h: Hit) => h.cue === cue;
  return (hitsInPlay(key).find(by) ?? madeHits(key).find(by))!;
};

/** Kept in the order given, so a row being edited stays put. */
export const setHits = (key: string, hits: readonly Hit[]) =>
  debug.set({
    hits: put(
      debug.get().hits,
      key,
      same(hits, madeHits(key)) ? undefined : hits,
    ),
  });
/** Its hits, what it hits with and its i-frames, as made. */
export const resetHits = (key: string) => {
  setHits(key, madeHits(key));
  const { rides, iframes, aerial } = debug.get();
  debug.set({
    focus: null,
    rides: put(rides, key, undefined),
    iframes: put(iframes, key, undefined),
    aerial: put(aerial, key, undefined),
  });
};
export const hitsChanged = (key: string) =>
  !!(
    debug.get().hits[key] ||
    debug.get().rides[key] ||
    debug.get().iframes[key] ||
    debug.get().aerial[key] !== undefined
  );

/** Comes off what the move hits with: not a spell, nor out of the sky. */
const rides = (h: Hit) => h.type !== "magic" && h.on !== "spot";
/** Goes over to whatever else the move is set to hit with: the code places the ones it fires. */
const moves = (h: Hit, was: HitAnchor) => rides(h) && !h.cue && h.on === was;
export const madeRide = (key: string): HitAnchor =>
  madeHits(key).find(rides)?.on ??
  MADE_RIDES[key] ??
  DEFAULT_RIDE[debug.get().classId];
/** What the move hits with: its new physical hits and projectiles come from it. */
export const rideOf = (key: string) => debug.get().rides[key] ?? madeRide(key);

/** A shape carried over to something else: a weapon's own starts over there, any other only moves with it. */
function carryOver(h: Hit, shape: ShapeDef, on: HitAnchor): ShapeDef {
  const from = ANCHOR_SHAPES[h.on],
    to = ANCHOR_SHAPES[on];
  if (h.type !== "physical")
    return {
      ...shape,
      at: [0, 1, 2].map(
        (i) => shape.at[i] + to.at[i] - from.at[i],
      ) as unknown as ShapeDef["at"],
    };
  if (same(shape, from)) return to;
  return { ...shape, at: to.at, yaw: to.yaw, pitch: to.pitch };
}
/** The hit on something else. */
export const rehang = (h: Hit, on: HitAnchor): Hit =>
  h.on === on
    ? h
    : {
        ...h,
        on,
        shape: h.shape.kind === "floor" ? h.shape : carryOver(h, h.shape, on),
      };
/** The move hits with something else: its hits go over with it, but spells and those put elsewhere by hand. */
export function setRide(key: string, on: HitAnchor) {
  const was = rideOf(key);
  setHits(
    key,
    hitsOf(key).map((h) => (moves(h, was) ? rehang(h, on) : h)),
  );
  debug.set({
    rides: put(debug.get().rides, key, on === madeRide(key) ? undefined : on),
  });
}

/** Moved to a frame, with when it ends and when it lets go. */
export function hitAt(key: string, h: Hit, f: number): Hit {
  const n = h.fly ? Infinity : clipFrames(key), // one that flies can land after the move
    by = (at: number | undefined) =>
      at === undefined ? undefined : Math.min(n, at + f - h.f);
  return { ...h, f, to: by(h.to), carry: by(h.carry) };
}
/** The hit as another type: it keeps its damage, its effect, when it strikes and, between spells and projectiles, its area. */
export const retype = (key: string, h: Hit, type: HitType) =>
  asType(h, type, rideOf(key));
/** The hit as a kind of projectile. */
export const asKind = (key: string, h: Hit, kind: ProjectileKind) =>
  projectile(h, kind, rideOf(key));
/** A new hit at a frame: like the move's last one of its type, on what the move hits with. */
export function newHit(
  key: string,
  f: number,
  type: HitType = hitsOf(key).at(-1)?.type ?? "physical",
): Hit {
  const on = rideOf(key),
    last = hitsOf(key)
      .filter((h) => h.type === type)
      .at(-1);
  if (!last) return startAs({ ...NEW_HIT, f }, type, on);
  const { cue: _, ...copy } = rides(last) ? rehang(last, on) : last,
    next = hitAt(key, copy, f);
  return next.fly ? next : { ...next, to: undefined };
}

/** The frame a hit first strikes on: its own, or for a projectile that strikes only where it lands, that one. */
export const strikesAt = ({ f, to, fly }: Hit) =>
  fly && !fly.way ? (to ?? f) : f;

/** Whether a hit rides a weapon, which moves far between two frames. */
export const onWeapon = (h: Pick<Hit, "on">) =>
  h.on === "right" || h.on === "left";
