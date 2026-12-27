import {
  CLIP_FPS,
  HIT_EFFECTS,
  MADE_HITS,
  NEW_HIT_SHAPE,
  NEW_LANDING,
  floorCircle,
} from "@/constants";
import type { Flight, Hit, Tuning } from "@/types";
import { effectOf } from "./effects";
import { asType } from "./hit-kinds";
import { same } from "./same";

type OldHit = Partial<Omit<Hit, "fly">> & {
  r?: number;
  ahead?: number;
  level?: boolean;
  fly?: OldFlight;
};
/** Before a projectile left and landed on frames, it had a speed, always struck on its way, and burst in a ball. */
type OldFlight = Omit<Flight, "reach"> & {
  reach?: Flight["reach"];
  /** One distance; with aim, or from the sky, the furthest it went. */
  range?: number;
  aim?: boolean;
  speed?: number;
  burst?: number;
};
export type OldHits = Record<string, readonly OldHit[]>;
/** The oldest saves had no effect, only speeds, and gave a hit a radius ahead of the hero: a standing capsule there. */
function readHit({ r, ahead, level, ...h }: OldHit): Hit {
  const { launch = 0, push = 0, effect, shape } = h;
  return {
    type: level ? "projectile" : "physical",
    f: 0,
    dmg: 60,
    on: shape ? "right" : "body",
    ...h,
    fly: h.fly as Flight | undefined, // brought up to date by flown
    ...(effect
      ? { effect, launch, push }
      : HIT_EFFECTS[effectOf(launch, push)].made),
    shape:
      shape ??
      (r === undefined
        ? NEW_HIT_SHAPE
        : {
            kind: "capsule",
            at: [0, 1, ahead ?? 0],
            size: [r, 2 + 2 * r, 0],
            yaw: 0,
            pitch: 0,
          }),
  };
}
/**
 * Before hits could carry, or be areas: a shield rush always took its foes along, a repeating hit on a weapon went with
 * it, and one where the skill lands was a circle of light.
 */
function upgrade(key: string, h: Hit): Hit {
  const { tick, shape } = h,
    carry = MADE_HITS[key]?.find(
      (m) => m.carry && m.on === h.on && h.to,
    )?.carry;
  if (tick && h.on === "spot" && shape.kind === "sphere")
    return {
      ...h,
      look: "light",
      shape: {
        kind: "floor",
        points: floorCircle(shape.size[0]).points.map(([x, z]) => [
          x + shape.at[0],
          z + shape.at[2],
        ]),
      },
    };
  if (tick && (h.on === "right" || h.on === "left"))
    return { ...h, tick: { ...tick, moves: true } };
  return carry && h.to! <= carry ? { ...h, carry } : h;
}
/** Before hits had a type: one kept level was a projectile, an area on the ground or where a skill lands a spell. */
function typed(key: string, h: Hit, was: OldHit): Hit {
  if (was.type || was.level) return h;
  const spell =
    h.shape.kind === "floor" || h.on === "spot" || (h.tick && !h.tick.moves);
  return {
    ...h,
    type: spell
      ? "magic"
      : (MADE_HITS[key]?.find((m) => m.on === h.on)?.type ?? "physical"),
  };
}
/** How far off one made by the first Projectile button was: a small ball in place of the area the move struck. */
const OLD_BALL = 0.35;
function flown(key: string, h: Hit): Hit {
  if (!h.fly || h.fly.reach !== undefined) return h;
  const { speed, burst, range = 8, aim, ...rest }: OldFlight = h.fly,
    fly: Flight = {
      ...rest,
      reach: aim || h.on === "spot" ? [0, range] : range,
    };
  if (!speed) return { ...h, fly };
  const size = h.shape.kind === "sphere" ? h.shape.size[0] : 0,
    made = MADE_HITS[key]?.find((m) => h.f === m.f || h.f === m.to);
  if (made && made.type !== "physical" && size === OLD_BALL && !burst) {
    const { dmg, effect, launch, push, power } = h;
    return {
      ...asType(made, "projectile", "right"),
      ...{ dmg, effect, launch, push, power },
    };
  }
  return {
    ...h,
    to: h.f + Math.max(1, Math.round((range / speed) * CLIP_FPS)),
    fly: {
      ...fly,
      way: true,
      ...(burst && {
        land: { shape: { ...NEW_LANDING, size: [burst, 0, 0] } },
      }),
    },
  };
}
/** The hits of a save, brought up to date; old: from before moves had a default weapon. */
export const readHits = (v: OldHits, old: boolean): Tuning["hits"] =>
  Object.fromEntries(
    Object.entries(v).map(([k, hits]) => [
      k,
      hits.map((was) => {
        const h = readHit(was);
        return flown(k, typed(k, old ? upgrade(k, h) : h, was));
      }),
    ]),
  );

const CROSS = "S03_GroundFist@Saint Cross";
/** Saint Cross was first set to fall 9 m away whatever he aimed at; it now falls where he aims, up to there. */
export const aimCross = (hits: Tuning["hits"]): Tuning["hits"] =>
  hits[CROSS]
    ? {
        ...hits,
        [CROSS]: hits[CROSS].map((h) =>
          h.fly && same(h.fly.reach, [9, 9])
            ? { ...h, fly: { ...h.fly, reach: [0, 9] as const } }
            : h,
        ),
      }
    : hits;
