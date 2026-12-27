import * as THREE from "three";
import type { Box, Contact, Round, Shape, Solid } from "@/types";
import { onFloor } from "./floor";
import { middle } from "./shapes";

const EPS = 1e-9;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The closest points of segments p1-q1 and p2-q2, into c1 and c2 (Ericson, Real-Time Collision Detection 5.1.9). */
function segSeg(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3,
) {
  const d1 = q1.clone().sub(p1),
    d2 = q2.clone().sub(p2),
    r = p1.clone().sub(p2),
    a = d1.dot(d1),
    e = d2.dot(d2),
    f = d2.dot(r);
  let s = 0,
    t = 0;
  if (a > EPS || e > EPS) {
    if (a <= EPS) t = clamp01(f / e);
    else {
      const c = d1.dot(r);
      if (e <= EPS) s = clamp01(-c / a);
      else {
        const b = d1.dot(d2),
          den = a * e - b * b;
        s = den > EPS ? clamp01((b * f - c * e) / den) : 0;
        t = (b * s + f) / e;
        if (t < 0) {
          t = 0;
          s = clamp01(-c / a);
        } else if (t > 1) {
          t = 1;
          s = clamp01((b - c) / a);
        }
      }
    }
  }
  c1.copy(p1).addScaledVector(d1, s);
  c2.copy(p2).addScaledVector(d2, t);
}

/** The point of the box nearest p, and p in the box's own coordinates. */
function onBox(
  p: THREE.Vector3,
  box: Box,
  out: THREE.Vector3,
  local?: THREE.Vector3,
) {
  const d = p.clone().sub(box.c),
    h = box.half.toArray();
  out.copy(box.c);
  box.axes.forEach((u, i) => {
    const v = d.dot(u);
    local?.setComponent(i, v);
    out.addScaledVector(u, Math.min(h[i], Math.max(-h[i], v)));
  });
  return out;
}

function roundRound(A: Round, B: Round): Contact | null {
  const c1 = new THREE.Vector3(),
    c2 = new THREE.Vector3();
  segSeg(A.a, A.b, B.a, B.b, c1, c2);
  const n = c2.sub(c1),
    d = n.length(),
    depth = A.r + B.r - d;
  if (depth <= 0) return null;
  if (d > EPS) n.divideScalar(d);
  else n.copy(middle(B).sub(middle(A)).setY(0)).normalize(); // axes cross: part them sideways
  if (n.lengthSq() < EPS) n.set(1, 0, 0);
  return { n, depth };
}

function roundBox(A: Round, B: Box): Contact | null {
  // distance from the box is convex along the segment: narrow in on its nearest point
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    at = (t: number) => p.lerpVectors(A.a, A.b, t),
    gap = (t: number) => onBox(at(t), B, q).distanceToSquared(p);
  let lo = 0,
    hi = 1;
  if (A.a.distanceToSquared(A.b) > EPS)
    for (let i = 0; i < 28; i++) {
      const m1 = lo + (hi - lo) / 3,
        m2 = hi - (hi - lo) / 3;
      if (gap(m1) <= gap(m2)) hi = m2;
      else lo = m1;
    }
  const local = new THREE.Vector3();
  onBox(at((lo + hi) / 2), B, q, local);
  const n = q.clone().sub(p),
    d = n.length();
  if (d >= A.r) return null;
  if (d > EPS) return { n: n.divideScalar(d), depth: A.r - d };
  // the segment is inside the box: out through the nearest face
  const h = B.half.toArray(),
    room = h.map((v, i) => v - Math.abs(local.getComponent(i))),
    i = room.indexOf(Math.min(...room));
  return {
    n: B.axes[i].clone().multiplyScalar(local.getComponent(i) > 0 ? -1 : 1),
    depth: A.r + room[i],
  };
}

/** Separating axis test over the 15 axes of two boxes. */
function boxBox(A: Box, B: Box): Contact | null {
  const d = B.c.clone().sub(A.c),
    axes = [...A.axes, ...B.axes];
  for (const u of A.axes)
    for (const v of B.axes) {
      const x = u.clone().cross(v);
      if (x.lengthSq() > 1e-6) axes.push(x.normalize());
    }
  const reach = (box: Box, L: THREE.Vector3) =>
    box.axes.reduce(
      (s, u, i) => s + box.half.getComponent(i) * Math.abs(u.dot(L)),
      0,
    );
  let best: Contact | null = null;
  for (const L of axes) {
    const along = d.dot(L),
      depth = reach(A, L) + reach(B, L) - Math.abs(along);
    if (depth <= 0) return null;
    if (!best || depth < best.depth)
      best = { n: L.clone().multiplyScalar(along < 0 ? -1 : 1), depth };
  }
  return best;
}

/** Whether, and how deep, two shapes overlap. */
export function contact(a: Solid, b: Solid): Contact | null {
  if (a.kind === "round")
    return b.kind === "round" ? roundRound(a, b) : roundBox(a, b);
  if (b.kind === "round") {
    const c = roundBox(b, a);
    return c && { n: c.n.negate(), depth: c.depth };
  }
  return boxBox(a, b);
}

/** Whether a blow reaches a body. */
export const overlaps = (blow: Shape, body: Solid) =>
  blow.kind === "floor" ? onFloor(blow, body) : contact(blow, body) !== null;
