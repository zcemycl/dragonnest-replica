import * as THREE from "three";
import { FLOOR_REACH } from "@/constants";
import type { Floor, FloorDef, Shape, Solid } from "@/types";
import { forward } from "./util";

type Flat = readonly [number, number];
/** Corners a round shape gets on the ground. */
const ROUND = 32;

/** A floor outline laid on the ground under a point, turned to face yaw. */
export function floorAt(def: FloorDef, at: THREE.Vector3, yaw: number): Floor {
  const f = forward(yaw);
  return {
    kind: "floor",
    y: 0,
    points: def.points.map(
      ([right, ahead]) =>
        new THREE.Vector3(
          at.x + f.x * ahead - f.z * right, // a figure facing +Z has its right toward -X
          0,
          at.z + f.z * ahead + f.x * right,
        ),
    ),
  };
}

/** Whether a point is inside an outline (even-odd). */
export function within([x, z]: Flat, outline: readonly Flat[]) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[i],
      [bx, bz] = outline[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside;
  }
  return inside;
}
/** How far a point is from a segment. */
export const near = ([x, z]: Flat, [ax, az]: Flat, [bx, bz]: Flat) => {
  const dx = bx - ax,
    dz = bz - az,
    l = dx * dx + dz * dz,
    t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};
const side = (a: Flat, b: Flat, p: Flat) =>
  Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
/** The gap between two segments; 0 when they cross. */
const apart = (a: Flat, b: Flat, c: Flat, d: Flat) =>
  side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)
    ? 0
    : Math.min(near(a, c, d), near(b, c, d), near(c, a, b), near(d, a, b));

/** A solid seen from above: the segments it is made of, the radius round them, and its lowest point. */
function footprint(s: Solid): { segs: [Flat, Flat][]; r: number; low: number } {
  if (s.kind === "round")
    return {
      segs: [
        [
          [s.a.x, s.a.z],
          [s.b.x, s.b.z],
        ],
      ],
      r: s.r,
      low: Math.min(s.a.y, s.b.y) - s.r,
    };
  const [u, v, w] = s.axes.map((a, i) =>
      a.clone().multiplyScalar(s.half.getComponent(i)),
    ),
    at = (i: number, j: number, k: number): Flat => [
      s.c.x + u.x * i + v.x * j + w.x * k,
      s.c.z + u.z * i + v.z * j + w.z * k,
    ],
    ends = [-1, 1];
  return {
    segs: ends.flatMap((i) =>
      ends.flatMap((j): [Flat, Flat][] => [
        [at(-1, i, j), at(1, i, j)],
        [at(i, -1, j), at(i, 1, j)],
        [at(i, j, -1), at(i, j, 1)],
      ]),
    ),
    r: 0,
    low: s.c.y - Math.abs(u.y) - Math.abs(v.y) - Math.abs(w.y),
  };
}

/** Whether a solid standing on the ground is over any part of a floor outline. */
export function onFloor({ points, y }: Floor, s: Solid) {
  const { segs, r, low } = footprint(s);
  if (low > y + FLOOR_REACH || points.length < 3) return false;
  const outline = points.map((p): Flat => [p.x, p.z]);
  return segs.some(
    ([a, b]) =>
      within(a, outline) ||
      outline.some((p, i) => apart(a, b, p, outline.at(i - 1)!) <= r),
  );
}

/** A random point inside. */
export function somewhere({ points }: Floor, out = new THREE.Vector3()) {
  const box = new THREE.Box3().setFromPoints(points),
    outline = points.map((p): Flat => [p.x, p.z]);
  for (let i = 0; i < 12; i++) {
    out.set(
      THREE.MathUtils.lerp(box.min.x, box.max.x, Math.random()),
      0,
      THREE.MathUtils.lerp(box.min.z, box.max.z, Math.random()),
    );
    if (within([out.x, out.z], outline)) break;
  }
  return out;
}
/** Its size (m²). */
export const floorSize = ({ points }: Floor) =>
  Math.abs(
    THREE.ShapeUtils.area(points.map((p) => new THREE.Vector2(p.x, p.z))),
  );
/** The radius of an outline that is round, else null. */
export function roundness({ points }: Floor, c: THREE.Vector3) {
  if (points.length < 16) return null;
  const rs = points.map((p) => p.distanceTo(c)),
    r = Math.max(...rs);
  return Math.min(...rs) > r * 0.97 ? r : null;
}

/** What a shape covers on the ground: the hull of what it is made of. */
export function covered(s: Shape): Floor {
  if (s.kind === "floor") return s;
  const { segs, r } = footprint(s),
    turns = r ? ROUND : 1,
    all = segs.flat().flatMap(([x, z]) =>
      Array.from({ length: turns }, (_, i): Flat => {
        const a = (i / turns) * Math.PI * 2;
        return [x + r * Math.sin(a), z + r * Math.cos(a)];
      }),
    );
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: readonly Flat[]) => {
    const out: Flat[] = [];
    for (const p of from) {
      while (out.length > 1 && side(out.at(-2)!, out.at(-1)!, p) <= 0)
        out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return {
    kind: "floor",
    y: 0,
    points: [...half(all), ...half([...all].reverse())].map(
      ([x, z]) => new THREE.Vector3(x, 0, z),
    ),
  };
}
