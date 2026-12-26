import type * as THREE from "three";
import { BODIES, HIT_EFFECTS } from "@/constants";
import type {
  BodyDef,
  BodyKind,
  FoeMove,
  Hit,
  HitEffect,
  Shape,
  ShapeDef,
  Throw,
} from "@/types";
import { overlaps } from "./contact";
import { debug, put } from "./debug-store";
import { place } from "./shapes";

/** A body as it is now: changed in the Collision window, or as made. */
export const bodyDef = (kind: BodyKind): BodyDef =>
  debug.get().bodies[kind] ?? BODIES[kind];

export const solidOf = (kind: BodyKind, pos: THREE.Vector3, yaw: number) =>
  place(bodyDef(kind).solid, pos, yaw);
export const hurtOf = (kind: BodyKind, pos: THREE.Vector3, yaw: number) =>
  bodyDef(kind).hurt.map((d) => place(d, pos, yaw));
/** Whether a blow's shape reaches any part of a body that takes hits. */
export const touches = (
  blow: Shape,
  kind: BodyKind,
  pos: THREE.Vector3,
  yaw: number,
) => bodyDef(kind).hurt.some((d) => overlaps(blow, place(d, pos, yaw)));
/** A monster's blow placed where it stands; none when it has no such blow. */
export function blowOf(
  kind: BodyKind,
  move: FoeMove,
  pos: THREE.Vector3,
  yaw: number,
) {
  const d = bodyDef(kind).attacks?.[move];
  return d ? place(d, pos, yaw) : null;
}

export function setBody(kind: BodyKind, def: BodyDef) {
  debug.set({ bodies: { ...debug.get().bodies, [kind]: def } });
}
export function resetBody(kind: BodyKind) {
  const { [kind]: _, ...rest } = debug.get().bodies;
  debug.set({ bodies: rest, focus: null });
}
export const bodyChanged = (kind: BodyKind) => !!debug.get().bodies[kind];

/** The shape a focus id names in a body ("solid", "hurt:1", "slam"). */
export function bodyShape(def: BodyDef, id: string): ShapeDef | undefined {
  if (id === "solid") return def.solid;
  if (id.startsWith("hurt:")) return def.hurt[Number(id.slice(5))];
  return def.attacks?.[id as FoeMove];
}

const NO_HITS: Hit[] = [];
/** The move's own hits; while it has any they replace its damage, in the fight and the preview. */
export const hitsOf = (key: string) => debug.get().hits[key] ?? NO_HITS;
/** Kept in the order given, so a row being edited stays put. */
export const setHits = (key: string, hits: Hit[]) =>
  debug.set({
    hits: put(debug.get().hits, key, hits.length ? hits : undefined),
  });

/** The effect chosen for a move's own damage, or null for the one it was made with. */
export const chosenThrow = (key: string | undefined): Throw | null => {
  const effect = key && debug.get().effects[key];
  return effect ? HIT_EFFECTS[effect].made : null;
};
export const chooseEffect = (key: string, effect: HitEffect | undefined) =>
  debug.set({ effects: put(debug.get().effects, key, effect) });
