import {
  AIR_LEAD,
  ANCHOR_SHAPES,
  NEW_SPELL,
  PROJECTILES,
  SKY,
} from "@/constants";
import type {
  Hit,
  HitAnchor,
  HitShape,
  HitType,
  ProjectileKind,
} from "@/types";

/** What stays whatever a hit becomes. */
type Kept = Pick<
  Hit,
  "f" | "dmg" | "effect" | "launch" | "push" | "power" | "lift" | "debuff"
>;
const kept = (h: Kept): Kept => ({
  f: h.f,
  dmg: h.dmg,
  effect: h.effect,
  launch: h.launch,
  push: h.push,
  power: h.power,
  lift: h.lift,
  debuff: h.debuff,
});

/** The shape this much further ahead. */
function shifted(shape: HitShape, by: number): HitShape {
  if (shape.kind === "floor")
    return { ...shape, points: shape.points.map(([x, z]) => [x, z + by]) };
  const [right, up, ahead] = shape.at;
  return { ...shape, at: [right, up, ahead + by] };
}
/** How far ahead its middle is. */
function aheadOf(shape: HitShape) {
  if (shape.kind !== "floor") return shape.at[2];
  const zs = shape.points.map((p) => p[1]);
  return (Math.min(...zs) + Math.max(...zs)) / 2;
}

/** The hit as a kind of projectile, from what the move hits with. */
export function projectile(
  h: Kept,
  { on, shape, frames = 0, fly, look }: ProjectileKind,
  ride: HitAnchor,
): Hit {
  const from = on ?? ride;
  return {
    ...kept(h),
    type: "projectile",
    on: from,
    shape: on ? shape : { ...shape, at: ANCHOR_SHAPES[from].at },
    ...(fly && { fly, to: h.f + frames }),
    look,
  };
}

/** A new hit of a type. */
export function startAs(h: Kept, type: HitType, ride: HitAnchor): Hit {
  if (type === "projectile") return projectile(h, PROJECTILES[0], ride);
  if (type === "magic") return { ...kept(h), type, ...NEW_SPELL };
  return { ...kept(h), type, on: ride, shape: ANCHOR_SHAPES[ride] };
}

/** A spell as a projectile whose landing strikes the same area on the same frame. */
function thrown(h: Hit, ride: HitAnchor): Hit {
  const sky = h.on === "spot",
    far = sky ? 0 : Math.max(1, Math.round(aheadOf(h.shape) * 2) / 2),
    to = Math.max(1, h.f),
    { tick, inside, look } = h;
  return {
    ...kept(h),
    type: "projectile",
    f: Math.max(0, to - AIR_LEAD),
    to,
    on: sky ? "spot" : ride,
    shape: PROJECTILES[0].shape,
    fly: {
      reach: sky ? [0, 8] : far,
      arc: sky ? SKY.made : 1,
      land: {
        shape: shifted(h.shape, -far),
        ...(tick && { tick: { every: tick.every, secs: tick.secs }, inside }),
      },
    },
    look,
  };
}
/** A projectile as a spell over the area it struck, on the frame it landed. */
function laid(h: Hit): Hit {
  const { fly, look, shape, on, to = h.f } = h;
  if (!fly) return { ...kept(h), type: "magic", on, shape, tick: h.tick, look };
  const { land, reach } = fly,
    ahead = typeof reach === "number" ? reach : null;
  return {
    ...kept(h),
    type: "magic",
    f: to,
    on: ahead === null ? "spot" : "body",
    ...(land
      ? { ...land, shape: shifted(land.shape, ahead ?? 0) }
      : { shape: NEW_SPELL.shape }),
    look,
  };
}

/** The hit as another type. */
export function asType(h: Hit, type: HitType, ride: HitAnchor): Hit {
  if (h.type === type) return h;
  if (h.type === "magic" && type === "projectile") return thrown(h, ride);
  if (h.type === "projectile" && type === "magic") return laid(h);
  return startAs(h, type, ride);
}
