import * as THREE from "three";
import { AREA_SPAN } from "@/constants";
import type {
  Box,
  HitShape,
  Round,
  Shape,
  ShapeDef,
  ShapeKind,
  Solid,
} from "@/types";
import { floorAt } from "./floor";

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

export const beam = (a: THREE.Vector3, b: THREE.Vector3, r: number): Round => ({
  kind: "round",
  a: a.clone(),
  b: b.clone(),
  r,
});
export const ball = (p: THREE.Vector3, r: number) => beam(p, p, r);

/** A blow on the ground round p: a standing capsule from a little below to well above, so foes thrown up are in it. */
export const pillar = (p: THREE.Vector3, r: number) =>
  beam(
    p.clone().setY(p.y - AREA_SPAN.below),
    p.clone().setY(p.y + AREA_SPAN.above),
    r,
  );

function boxAt(
  c: THREE.Vector3,
  size: readonly number[],
  q: THREE.Quaternion,
): Box {
  return {
    kind: "box",
    c,
    half: new THREE.Vector3(size[0] / 2, size[1] / 2, size[2] / 2),
    axes: [
      new THREE.Vector3(1, 0, 0).applyQuaternion(q),
      new THREE.Vector3(0, 1, 0).applyQuaternion(q),
      new THREE.Vector3(0, 0, 1).applyQuaternion(q),
    ],
  };
}

/** A blow in front of `from` facing yaw: w wide, reaching d ahead and `back` behind, as tall as a ground blow. */
export function front(
  from: THREE.Vector3,
  yaw: number,
  w: number,
  d: number,
  back = 0,
): Box {
  const h = AREA_SPAN.below + AREA_SPAN.above,
    q = new THREE.Quaternion().setFromAxisAngle(UP, yaw),
    c = new THREE.Vector3(0, h / 2 - AREA_SPAN.below, (d - back) / 2)
      .applyQuaternion(q)
      .add(from);
  return boxAt(c, [w, h, d + back], q);
}

/** A shape as authored, put on something at pos turned by q: its place and turn are in that thing's own axes. */
export function placeOn(
  def: ShapeDef,
  pos: THREE.Vector3,
  q: THREE.Quaternion,
): Solid {
  const [right, up, ahead] = def.at,
    c = new THREE.Vector3(-right, up, ahead) // a figure facing +Z has its right toward -X
      .applyQuaternion(q)
      .add(pos),
    turn = q
      .clone()
      .multiply(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(def.pitch * DEG, def.yaw * DEG, 0, "YXZ"),
        ),
      );
  if (def.kind === "box") return boxAt(c, def.size, turn);
  const r = def.size[0];
  if (def.kind === "sphere") return ball(c, r);
  const half = Math.max(0, def.size[1] / 2 - r),
    dir = UP.clone().applyQuaternion(turn).multiplyScalar(half);
  return beam(c.clone().sub(dir), c.clone().add(dir), r);
}

/** A shape as authored, put on an owner standing at pos and facing yaw. */
export const place = (def: ShapeDef, pos: THREE.Vector3, yaw: number) =>
  placeOn(def, pos, new THREE.Quaternion().setFromAxisAngle(UP, yaw));
/** A hit's shape from a point on the ground or in the air, facing yaw; a floor outline is laid flat under it. */
export const lay = (def: HitShape, pos: THREE.Vector3, yaw: number): Shape =>
  def.kind === "floor" ? floorAt(def, pos, yaw) : place(def, pos, yaw);

/** The shape's middle. */
export function middle(s: Shape, out = new THREE.Vector3()) {
  if (s.kind === "box") return out.copy(s.c);
  if (s.kind === "round") return out.copy(s.a).add(s.b).multiplyScalar(0.5);
  return new THREE.Box3().setFromPoints(s.points).getCenter(out);
}

/** A solid moved by this much. */
export const moved = (s: Solid, by: THREE.Vector3): Solid =>
  s.kind === "box"
    ? { ...s, c: s.c.clone().add(by) }
    : { ...s, a: s.a.clone().add(by), b: s.b.clone().add(by) };

/** The same shape as another kind, about as big. */
export function reshape(def: ShapeDef, kind: ShapeKind): ShapeDef {
  const [a, b, c] = def.size,
    r = def.kind === "box" ? Math.min(a, c) / 2 : a, // its radius, as near as it has one
    tall = def.kind === "box" ? b : def.kind === "capsule" ? b : 2 * a;
  const size: ShapeDef["size"] =
    kind === "sphere"
      ? [def.kind === "box" ? Math.max(a, b, c) / 2 : r, 0, 0]
      : kind === "capsule"
        ? [r, Math.max(tall, 2 * r), 0]
        : [2 * r, tall, 2 * r];
  return { ...def, kind, size };
}
