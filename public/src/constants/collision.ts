import type {
  BodyDef,
  BodyKind,
  FoeMove,
  HitAnchor,
  HitShape,
  ShapeDef,
  ShapeField,
  ShapeKind,
} from "@/types";

export const sphere = (r: number, up: number, ahead = 0): ShapeDef => ({
  kind: "sphere",
  at: [0, up, ahead],
  size: [r, 0, 0],
  yaw: 0,
  pitch: 0,
});
export const capsule = (
  r: number,
  len: number,
  up: number,
  ahead = 0,
): ShapeDef => ({
  kind: "capsule",
  at: [0, up, ahead],
  size: [r, len, 0],
  yaw: 0,
  pitch: 0,
});
export const box = (
  w: number,
  h: number,
  d: number,
  up: number,
  ahead = 0,
): ShapeDef => ({
  kind: "box",
  at: [0, up, ahead],
  size: [w, h, d],
  yaw: 0,
  pitch: 0,
});

/** Every body as made: a standing capsule to bump with, capsules, boxes and spheres to take blows, and each monster's blows. */
export const BODIES: Record<BodyKind, BodyDef> = {
  hero: {
    solid: capsule(0.32, 1.7, 0.85),
    hurt: [capsule(0.38, 1.8, 0.9)],
  },
  grunt: {
    solid: capsule(0.4, 1.3, 0.65),
    hurt: [capsule(0.42, 1.25, 0.62), sphere(0.3, 1.3, 0.05)],
    attacks: { slash: box(2.4, 1.6, 1.9, 0.8, 1) },
  },
  thrower: {
    solid: capsule(0.38, 1.2, 0.6),
    hurt: [capsule(0.4, 1.2, 0.6), sphere(0.28, 1.22, 0.05)],
  },
  brute: {
    solid: capsule(0.72, 2.2, 1.1),
    hurt: [box(1.6, 1.8, 1.2, 0.9), sphere(0.5, 2.1, 0.15)],
    attacks: {
      // the slams are ground blows: flat, so that they pass under her when she is well up
      slam: { ...box(5, 1.8, 5, 0.9, 2), stops: true },
      charge: { ...box(2.6, 2, 2.6, 1, 0.8), stops: true },
    },
  },
  boss: {
    solid: capsule(1.2, 4, 2),
    hurt: [box(3, 3.4, 2.2, 1.7), sphere(0.9, 3.9, 0.3)],
    attacks: {
      slam: { ...box(8.6, 2.4, 8.6, 1.2, 3.4), stops: true },
      charge: { ...box(3.6, 3, 3.4, 1.5, 1), stops: true },
    },
  },
};

export const BODY_NAMES: readonly (readonly [string, BodyKind])[] = [
  ["You", "hero"],
  ["Goblin", "grunt"],
  ["Thrower", "thrower"],
  ["Pig", "brute"],
  ["Ox", "boss"],
];
export const FOE_MOVE_NAMES: Record<FoeMove, string> = {
  slash: "Slash",
  slam: "Slam",
  charge: "Charge",
};
/** What a monster's blow does to the move it lands on (BlowDef.stops). */
export const BLOW_STRENGTHS: readonly (readonly [string, boolean])[] = [
  ["Only hurts", false],
  ["Stops your move", true],
];

/** A ground blow reaches this far below and above where it lands (m). */
export const AREA_SPAN = { below: 1, above: 3 };
/** Radius of a flying shot: the hero's, and a monster's. */
export const SHOT_RADIUS = { hero: 0.55, foe: 0.4 };

/** A new hit: a ball round the mace head. */
export const NEW_HIT_SHAPE: ShapeDef = sphere(0.5, 0);
export const NEW_HURT_SHAPE: ShapeDef = sphere(0.4, 1);
export const HIT_ANCHORS: readonly (readonly [string, HitAnchor])[] = [
  ["Mace", "right"],
  ["Shield", "left"],
  ["Body", "body"],
  ["Landing", "spot"],
];
/** How a hit's place reads on what it rides. */
export const ANCHOR_HINTS: Record<HitAnchor, string> = {
  right: "From the mace head; Up runs along the handle.",
  left: "From the shield's face; Up points out of it.",
  body: "From your feet, facing ahead.",
  spot: "Where the skill lands, or where you aim (up to 8 m).",
};
export const SHAPE_KINDS: readonly (readonly [string, ShapeKind])[] = [
  ["Sphere", "sphere"],
  ["Capsule", "capsule"],
  ["Box", "box"],
];
export const HIT_SHAPES: readonly (readonly [string, HitShape["kind"]])[] = [
  ...SHAPE_KINDS,
  ["Floor", "floor"],
];

const AT: readonly ShapeField[] = [
  { label: "Ahead", of: "at", i: 2, min: -4, max: 12 },
  { label: "Up", of: "at", i: 1, min: -1, max: 6 },
  { label: "Right", of: "at", i: 0, min: -4, max: 4 },
];
/** Sliders per kind of shape: where it is, then how big. */
export const SHAPE_FIELDS: Record<ShapeKind, readonly ShapeField[]> = {
  sphere: [...AT, { label: "Radius", of: "size", i: 0, min: 0.1, max: 6 }],
  capsule: [
    ...AT,
    { label: "Radius", of: "size", i: 0, min: 0.1, max: 6 },
    { label: "Length", of: "size", i: 1, min: 0.2, max: 24 },
  ],
  box: [
    ...AT,
    { label: "Width", of: "size", i: 0, min: 0.1, max: 10 },
    { label: "Height", of: "size", i: 1, min: 0.1, max: 10 },
    { label: "Depth", of: "size", i: 2, min: 0.1, max: 10 },
  ],
};
export const SHAPE_STEP = 0.05;
