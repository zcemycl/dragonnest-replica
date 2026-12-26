import type {
  FloorPoint,
  Hit,
  HitAnchor,
  HitType,
  HitTypeInfo,
  ProjectileKind,
  ShapeDef,
} from "@/types";
import { box, sphere } from "./collision";
import { NEW_TICK, floorCircle } from "./floor";

/** The three kinds of hit: how each reads in the windows, its colour there and in X-ray, and what it can come from. */
export const HIT_TYPES: Record<HitType, HitTypeInfo> = {
  physical: {
    name: "Physical",
    hint: "The mace, shield or body itself strikes.",
    css: "rgb(103 232 249)",
    hex: 0x40e0ff,
    from: "Hits with",
    anchors: ["right", "left", "body"],
  },
  projectile: {
    name: "Projectile",
    hint: "Travels: strikes on its way, where it lands, or both.",
    css: "rgb(250 204 21)",
    hex: 0xffd21a,
    from: "Leaves",
    anchors: ["right", "left", "body", "spot"],
  },
  magic: {
    name: "Magic",
    hint: "An area with its own look and effect.",
    css: "rgb(192 132 252)",
    hex: 0xb060ff,
    from: "Laid at",
    anchors: ["body", "spot", "right", "left"],
  },
};
export const HIT_TYPE_LIST = Object.keys(HIT_TYPES) as HitType[];

/** Leaving a weapon, it comes to chest height within about settle (m). Collisions are checked every step (m). */
export const FLIGHT = { chest: 0.9, settle: 1.2, step: 0.2 };
/** How far off one lands (m), for the sliders. */
export const REACH = { min: 0, max: 24, step: 0.5 };
export const FLIGHT_ARC = { min: 0, max: 8, step: 0.1 };
/** How high one out of the sky starts. */
export const SKY = { made: 12, min: 2, max: 24, step: 0.5 };
/** Frames a projectile can be in the air: more than the move has left, it lands after it. */
export const AIR_FRAMES = { min: 1, max: 90 };
/** A spell made a projectile comes this many frames ahead of when it struck. */
export const AIR_LEAD = 8;

const SMALL = sphere(0.25, 0);
/** What strikes where one lands, once turned on. */
export const NEW_LANDING: ShapeDef = sphere(2, 0);
export const PROJECTILES: readonly ProjectileKind[] = [
  {
    name: "Arrow",
    hint: "Small. The first enemy stops it; nothing behind is hit.",
    shape: SMALL,
    frames: 20,
    fly: { way: true, reach: 14, arc: 0 },
    look: "light",
  },
  {
    name: "Piercing",
    hint: "Goes through every enemy on its way.",
    shape: SMALL,
    frames: 20,
    fly: { way: true, pierce: true, reach: 14, arc: 0 },
    look: "lightning",
  },
  {
    name: "Bomb",
    hint: "Lobbed over enemies; strikes an area where it lands.",
    shape: SMALL,
    frames: 24,
    fly: { reach: [2, 8], arc: 2.5, land: { shape: NEW_LANDING } },
    look: "fire",
  },
  {
    name: "From the sky",
    hint: "Falls where you aim and strikes a big area, like Saint Cross.",
    on: "spot",
    shape: sphere(0.8, 0),
    frames: 8,
    fly: { reach: [0, 8], arc: SKY.made, land: { shape: sphere(3.4, 0) } },
    look: "light",
  },
  {
    name: "Beam",
    hint: "Fills the whole area in front at once.",
    on: "body",
    shape: box(1.2, 1.6, 8, 0.8, 4.5),
    look: "light",
  },
];
/** What a new spell starts as. */
export const NEW_SPELL: Pick<Hit, "on" | "shape" | "tick" | "look"> = {
  on: "body" satisfies HitAnchor,
  shape: floorCircle(2, 2.5),
  tick: NEW_TICK,
  look: "light",
};

/** On the drawing pad and on the ground: him, facing ahead, and where a skill lands (m). */
export const HIM_MARK: readonly FloorPoint[] = [
  [0, 0.5],
  [0.34, -0.4],
  [0, -0.2],
  [-0.34, -0.4],
];
export const SPOT_MARK: readonly FloorPoint[] = [
  [0, 0.3],
  [0.3, 0],
  [0, -0.3],
  [-0.3, 0],
];
