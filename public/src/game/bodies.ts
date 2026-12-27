import type * as THREE from "three";
import { BODIES } from "@/constants";
import type { BodyDef, BodyKind, FoeMove, Shape } from "@/types";
import { overlaps } from "./contact";
import { debug } from "./debug-store";
import { place } from "./shapes";

/** A body as it is now: the draft while the debug windows are open, else what is set, else as made. */
export function bodyDef(kind: BodyKind): BodyDef {
  const s = debug.get();
  return (s.open ? s : s.live).bodies[kind] ?? BODIES[kind];
}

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

/** Whether a monster's blow breaks off the move it lands on; a body saved before blows said so goes by how it was made. */
export const stopsHim = (kind: BodyKind, move: FoeMove) =>
  bodyDef(kind).attacks?.[move]?.stops ??
  BODIES[kind].attacks?.[move]?.stops ??
  false;

export function setBody(kind: BodyKind, def: BodyDef) {
  debug.set({ bodies: { ...debug.get().bodies, [kind]: def } });
}
export function resetBody(kind: BodyKind) {
  const { [kind]: _, ...rest } = debug.get().bodies;
  debug.set({ bodies: rest, focus: null });
}
export const bodyChanged = (kind: BodyKind) => !!debug.get().bodies[kind];
