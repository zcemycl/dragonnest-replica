import * as THREE from "three";
import type { Look } from "../types";
import { TAU } from "../util";
import { ball, blade, box, cone, cyl, join, part, pill, torus } from "./part";

export function weapon_cannon(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;
  return {
    main: join([
      part(cyl(0.15, 0.13, 0.8), metal, { p: [0, 0.32, 0] }),
      part(cyl(0.19, 0.17, 0.16), trim, { p: [0, 0.72, 0] }),
      part(cyl(0.12, 0.12, 0.04), glow, { p: [0, 0.81, 0] }),
      part(box(0.1, 0.34, 0.12), dark, { p: [0, 0.2, -0.18] }),
      part(cyl(0.055, 0.055, 0.4), glow, { p: [0.15, 0.3, 0] }),
      part(cyl(0.16, 0.16, 0.08), dark, { p: [0, 0.02, 0] }),
    ]),
  };
}

export function weapon_chakram(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;

  const ring = () =>
    join([
      part(torus(0.3, 0.035), metal, { p: [0, 0.26, 0] }),
      part(torus(0.22, 0.016), glow, { p: [0, 0.26, 0] }),
      ...Array.from({ length: 7 }, (_, i) =>
        part(cone(0.05, 0.16, 4), trim, {
          p: [
            Math.sin((i / 7) * TAU) * 0.37,
            0.26 + Math.cos((i / 7) * TAU) * 0.37,
            0,
          ],
          r: [0, 0, -(i / 7) * TAU],
        }),
      ),
      part(pill(0.03, 0.14), dark, { r: [0, 0, Math.PI / 2] }),
    ]);
  return { main: ring(), off: ring() };
}

export function weapon_daggers(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;

  const d = () =>
    join([
      part(
        blade(
          [
            [-0.05, 0.1],
            [-0.1, 0.5],
            [0.12, 0.92],
            [0.1, 0.5],
            [0.05, 0.1],
          ],
          0.03,
        ),
        metal,
      ),
      part(box(0.24, 0.05, 0.08), trim, { p: [0, 0.09, 0] }),
      part(cyl(0.028, 0.028, 0.22), dark),
      part(ball(0.04), glow, { p: [0, -0.12, 0] }),
    ]);
  return { main: d(), off: d() };
}

export function weapon_lance(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;
  return {
    main: join([
      part(cyl(0.028, 0.032, 1.9), dark, { p: [0, 0.2, 0] }),
      part(cone(0.13, 0.75, 4), metal, { p: [0, 1.5, 0], s: [1, 1, 0.45] }),
      part(cone(0.16, 0.22, 6), trim, {
        p: [0, 1.12, 0],
        r: [Math.PI, 0, 0],
      }),
      part(torus(0.12, 0.025), glow, {
        p: [0, 1.04, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      part(cone(0.06, 0.2), trim, { p: [0, -0.82, 0], r: [Math.PI, 0, 0] }),
    ]),
  };
}

export function weapon_gauntlets(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;

  const f = () =>
    join([
      part(box(0.34, 0.36, 0.34), metal, { p: [0, 0.12, 0] }),
      part(box(0.38, 0.1, 0.38), trim, { p: [0, -0.08, 0] }),
      part(cyl(0.1, 0.13, 0.2), dark, { p: [0, -0.2, 0] }),
      ...[-0.11, 0, 0.11].map((x) =>
        part(box(0.085, 0.13, 0.12), dark, { p: [x, 0.34, 0.08] }),
      ),
      part(cyl(0.07, 0.07, 0.36), glow, {
        p: [0, 0.12, 0],
        r: [Math.PI / 2, 0, 0],
      }),
    ]);
  return { main: f(), off: f() };
}

export function weapon_katana(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;
  return {
    main: join([
      part(
        blade(
          [
            [-0.03, 0.14],
            [-0.02, 0.7],
            [0.05, 1.3],
            [0.07, 1.28],
            [0.045, 0.7],
            [0.035, 0.14],
          ],
          0.018,
        ),
        metal,
      ),
      part(
        blade(
          [
            [0.018, 0.16],
            [0.03, 0.7],
            [0.066, 1.24],
            [0.045, 0.7],
            [0.035, 0.16],
          ],
          0.024,
        ),
        glow,
      ),
      part(cyl(0.085, 0.085, 0.025), trim, { p: [0, 0.12, 0] }),
      part(cyl(0.026, 0.03, 0.34), dark, { p: [0, -0.05, 0] }),
    ]),
  };
}
