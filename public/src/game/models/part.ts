import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU } from "../util";

type V = [number, number, number];
interface Place {
  p?: V;
  r?: V;
  s?: V | number;
}

/** Bakes colour and placement into a primitive, so each limb ends up as one draw call. */
export function part(
  geo: THREE.BufferGeometry,
  color: number,
  at: Place = {},
): THREE.BufferGeometry {
  const g = geo.index ? geo : geo.clone();
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const s =
    at.s === undefined
      ? [1, 1, 1]
      : typeof at.s === "number"
        ? [at.s, at.s, at.s]
        : at.s;
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...(at.p ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...(at.r ?? [0, 0, 0])),
      ),
      new THREE.Vector3(...(s as V)),
    ),
  );
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

export const ball = (r = 1, w = 18, h = 14) =>
  new THREE.SphereGeometry(r, w, h);
export const half = (r = 1, k = 0.5) =>
  new THREE.SphereGeometry(r, 20, 12, 0, TAU, 0, Math.PI * k);
export const box = (x: number, y: number, z: number) =>
  new THREE.BoxGeometry(x, y, z);
export const cyl = (a: number, b: number, h: number, n = 12) =>
  new THREE.CylinderGeometry(a, b, h, n);
export const cone = (r: number, h: number, n = 8) =>
  new THREE.ConeGeometry(r, h, n);
export const pill = (r: number, h: number) =>
  new THREE.CapsuleGeometry(r, h, 5, 10);
export const torus = (r: number, t: number, arc = TAU) =>
  new THREE.TorusGeometry(r, t, 8, 28, arc);

export function blade(profile: [number, number][], depth: number) {
  const s = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.02,
    bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}
