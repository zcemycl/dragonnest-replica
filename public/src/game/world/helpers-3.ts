import * as THREE from "three";
import { join, part } from "../models";
import { TAU } from "../util";

export const propParts = {
  cage: () =>
    join([
      part(new THREE.CylinderGeometry(1, 1, 0.12, 14), 0x4a3a2a, {
        p: [0, 0.06, 0],
      }),
      ...Array.from({ length: 12 }, (_, i) =>
        part(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 5), 0x3a2e24, {
          p: [
            Math.sin((i / 12) * TAU) * 0.95,
            0.9,
            Math.cos((i / 12) * TAU) * 0.95,
          ],
        }),
      ),
      part(new THREE.TorusGeometry(0.97, 0.05, 5, 18), 0x5a4630, {
        p: [0, 1.7, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(new THREE.TorusGeometry(0.97, 0.04, 5, 10, Math.PI), 0x4a3a2a, {
          p: [0, 1.7, 0],
          r: [0, (i / 6) * Math.PI, 0],
          s: [1, 0.7, 1],
        }),
      ),
    ]),
  tent: () =>
    join([
      part(new THREE.ConeGeometry(1.9, 2.4, 6, 1, true), 0x8a6c48, {
        p: [0, 1.2, 0],
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(new THREE.CylinderGeometry(0.04, 0.05, 3.1, 5), 0x4a3626, {
          p: [
            Math.sin((i / 6) * TAU) * 0.85,
            1.4,
            Math.cos((i / 6) * TAU) * 0.85,
          ],
          r: [
            -Math.cos((i / 6) * TAU) * 0.66,
            0,
            Math.sin((i / 6) * TAU) * 0.66,
          ],
        }),
      ),
      part(new THREE.BoxGeometry(0.9, 1.1, 0.1), 0x2a1c16, {
        p: [0, 0.5, 1.4],
        r: [-0.65, 0, 0],
      }),
    ]),
  crates: () =>
    join([
      part(new THREE.BoxGeometry(0.9, 0.9, 0.9), 0x7a5a38, {
        p: [0, 0.45, 0],
        r: [0, 0.2, 0],
      }),
      part(new THREE.BoxGeometry(0.96, 0.12, 0.96), 0x4e3824, {
        p: [0, 0.45, 0],
        r: [0, 0.2, 0],
      }),
      part(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12), 0x6a4a30, {
        p: [0.95, 0.48, 0.3],
      }),
      part(new THREE.TorusGeometry(0.37, 0.03, 5, 14), 0x8a8a90, {
        p: [0.95, 0.7, 0.3],
        r: [Math.PI / 2, 0, 0],
      }),
      part(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8), 0xb8a480, {
        p: [0.2, 0.28, 0.95],
        r: [0, 0, Math.PI / 2],
      }),
    ]),
  banner: () =>
    join([
      part(new THREE.CylinderGeometry(0.05, 0.07, 4, 6), 0x4a3626, {
        p: [0, 2, 0],
      }),
      part(new THREE.BoxGeometry(1, 0.07, 0.07), 0x4a3626, { p: [0, 3.7, 0] }),
      part(new THREE.BoxGeometry(0.85, 1.6, 0.03), 0xffffff, {
        p: [0, 2.85, 0.03],
      }),
      part(new THREE.SphereGeometry(0.18, 10, 8), 0xe6dcc0, {
        p: [0, 4.05, 0],
      }),
      part(new THREE.ConeGeometry(0.2, 0.4, 4), 0xffffff, {
        p: [0, 1.9, 0.03],
        r: [Math.PI, 0, 0],
        s: [2, 1, 0.1],
      }),
    ]),
  fire: () =>
    join([
      ...Array.from({ length: 9 }, (_, i) =>
        part(new THREE.DodecahedronGeometry(0.2), 0x6a6660, {
          p: [
            Math.sin((i / 9) * TAU) * 0.75,
            0.1,
            Math.cos((i / 9) * TAU) * 0.75,
          ],
        }),
      ),
      ...[0, 1, 2, 3].map((i) =>
        part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6), 0x3a2418, {
          p: [0, 0.22, 0],
          r: [1.2, i * 0.8, 0],
        }),
      ),
    ]),
  column: () =>
    join([
      part(new THREE.BoxGeometry(1.7, 0.4, 1.7), 0x8880b0, { p: [0, 0.2, 0] }),
      part(new THREE.CylinderGeometry(0.55, 0.62, 5, 12), 0x9c94c4, {
        p: [0, 2.9, 0],
      }),
      part(new THREE.TorusGeometry(0.6, 0.1, 6, 16), 0x7870a4, {
        p: [0, 0.5, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      part(new THREE.BoxGeometry(1.5, 0.4, 1.5), 0x8880b0, { p: [0, 5.5, 0] }),
    ]),
  crystal: () =>
    join(
      [0, 1, 2, 3, 4].map((i) =>
        part(
          new THREE.ConeGeometry(0.34 - i * 0.03, 2.8 - i * 0.4, 5),
          i % 2 ? 0xffffff : 0xd8d8ff,
          {
            p: [
              Math.sin(i * 1.9) * 0.42 * Math.min(1, i),
              1 - i * 0.12,
              Math.cos(i * 1.9) * 0.42 * Math.min(1, i),
            ],
            r: [Math.cos(i * 1.9) * 0.3, 0, -Math.sin(i * 1.9) * 0.3],
          },
        ),
      ),
    ),
};
