import * as THREE from "three";
import type { Look } from "../types";
import { TAU } from "../util";
import { ball, blade, box, cone, cyl, join, part, pill, torus } from "./part";

export function weapon_greatsword(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;
  return {
    main: join([
      part(
        blade(
          [
            [-0.13, 0.2],
            [-0.17, 1.15],
            [0, 1.55],
            [0.17, 1.15],
            [0.13, 0.2],
          ],
          0.05,
        ),
        metal,
      ),
      part(
        blade(
          [
            [-0.035, 0.22],
            [-0.035, 1.2],
            [0, 1.3],
            [0.035, 1.2],
            [0.035, 0.22],
          ],
          0.09,
        ),
        glow,
      ),
      part(box(0.5, 0.09, 0.12), trim, { p: [0, 0.17, 0] }),
      part(ball(0.07), glow, { p: [0, 0.17, 0.06] }),
      part(cyl(0.032, 0.032, 0.36), dark),
      part(ball(0.055), trim, { p: [0, -0.2, 0] }),
    ]),
  };
}

export function weapon_staff(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { trim, dark, glow } = l;
  return {
    main: join([
      part(cyl(0.028, 0.036, 1.35), dark, { p: [0, 0.25, 0] }),
      part(torus(0.17, 0.028, 4.6), trim, {
        p: [0, 1.1, 0],
        r: [0, 0, -0.75],
      }),
      part(new THREE.OctahedronGeometry(0.11), glow, { p: [0, 1.1, 0] }),
      part(cone(0.05, 0.16), trim, {
        p: [0, -0.48, 0],
        r: [Math.PI, 0, 0],
      }),
    ]),
  };
}

export function weapon_bow(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { trim, dark, glow } = l;
  return {
    main: join([
      part(torus(0.62, 0.032, 2.3), trim, {
        p: [-0.42, 0, 0],
        r: [0, 0, -1.15],
      }),
      part(pill(0.045, 0.16), dark, { p: [0.2, 0, 0] }),
      part(cyl(0.006, 0.006, 1.13), 0xffffff, { p: [-0.17, 0, 0] }),
      part(cone(0.06, 0.22), glow, { p: [-0.18, 0.6, 0], r: [0, 0, 0.7] }),
      part(cone(0.06, 0.22), glow, { p: [-0.18, -0.6, 0], r: [0, 0, 2.4] }),
    ]),
  };
}

export function weapon_mace(l: Look): {
  main: THREE.BufferGeometry;
  off?: THREE.BufferGeometry;
} {
  const { metal, trim, dark, glow } = l;
  return {
    main: join([
      part(cyl(0.03, 0.034, 0.7), dark, { p: [0, 0.2, 0] }),
      part(ball(0.15), metal, { p: [0, 0.64, 0] }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(box(0.045, 0.3, 0.15), trim, {
          p: [
            Math.sin((i / 6) * TAU) * 0.15,
            0.64,
            Math.cos((i / 6) * TAU) * 0.15,
          ],
          r: [0, (i / 6) * TAU, 0],
        }),
      ),
      part(cone(0.05, 0.16), glow, { p: [0, 0.87, 0] }),
    ]),
    off: join([
      part(
        blade(
          [
            [-0.28, 0.3],
            [0, 0.4],
            [0.28, 0.3],
            [0.24, -0.12],
            [0, -0.44],
            [-0.24, -0.12],
          ],
          0.05,
        ),
        trim,
      ),
      part(
        blade(
          [
            [-0.21, 0.24],
            [0, 0.31],
            [0.21, 0.24],
            [0.18, -0.1],
            [0, -0.34],
            [-0.18, -0.1],
          ],
          0.09,
        ),
        metal,
      ),
      part(box(0.06, 0.4, 0.13), glow),
      part(box(0.28, 0.06, 0.13), glow, { p: [0, 0.07, 0] }),
    ]),
  };
}
