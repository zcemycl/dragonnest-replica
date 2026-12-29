import type { Hit, HitAnchor, ShapeDef, Throw } from "@/types";
import { box, sphere } from "../collision";
import { HIT_EFFECTS } from "../debug";

export const stagger = HIT_EFFECTS.stagger.made;
export const float = (launch: number): Throw => ({
  ...HIT_EFFECTS.float.made,
  launch,
});
export const blow = (launch: number): Throw => ({
  ...HIT_EFFECTS.blow.made,
  launch,
});
/** Straight up, and a big foe with it. */
export const lifted = (launch: number): Throw => ({
  effect: "float",
  launch,
  push: 0,
  lift: true,
});

export const MACE = sphere(0.45, 0);
/** Round the shield, a hand's width out from it. */
export const SHIELD: ShapeDef = box(0.7, 0.4, 0.8, 0.1);

/** The shape a hit starts with on each thing it can ride. */
export const ANCHOR_SHAPES: Record<HitAnchor, ShapeDef> = {
  right: MACE,
  left: SHIELD,
  body: sphere(0.6, 0.9, 0.5),
  spot: sphere(2, 0),
};

export type Hits = Record<string, readonly Hit[]>;
