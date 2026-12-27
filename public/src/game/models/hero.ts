import * as THREE from "three";
import type { ClassDef } from "../types";
import { faceTexture, hairParts } from "./face";
import { hatParts } from "./hats";
import { TAU } from "../util";
import { ball, box, cyl, half, join, part, pill, torus } from "./part";
import type { Dims, RigSpec } from "./types";
import { weaponGeometry } from "./weapons";

const HERO_DIMS: Dims = {
  hip: 0.42,
  torso: 0.42,
  shoulder: 0.235,
  arm: 0.34,
  leg: 0.4,
  legGap: 0.105,
};

export function heroSpec(def: ClassDef): RigSpec {
  const l = def.look,
    w = weaponGeometry(def.weapon, l);
  const torso = [
    part(cyl(0.15, 0.2, 0.36, 14), l.main, {
      p: [0, 0.2, 0],
      s: [1.1, 1, 0.85],
    }),
    part(cyl(0.205, 0.215, 0.07, 14), l.dark, {
      p: [0, 0.05, 0],
      s: [1.08, 1, 0.88],
    }),
    part(box(0.09, 0.08, 0.04), l.trim, { p: [0, 0.05, 0.19] }),
    part(ball(0.045), l.glow, { p: [0, 0.3, 0.145] }),
  ];
  if (l.outfit === "coat")
    torso.push(
      part(
        new THREE.CylinderGeometry(0.2, 0.36, 0.42, 16, 1, true, 0.5, TAU - 1),
        l.main,
        { p: [0, -0.13, 0] },
      ),
      part(
        new THREE.CylinderGeometry(
          0.365,
          0.375,
          0.05,
          16,
          1,
          true,
          0.5,
          TAU - 1,
        ),
        l.trim,
        { p: [0, -0.34, 0] },
      ),
      part(torus(0.15, 0.045), l.trim, {
        p: [0, 0.38, 0],
        r: [Math.PI / 2, 0, 0],
      }),
    );
  if (l.outfit === "dress")
    torso.push(
      part(new THREE.CylinderGeometry(0.19, 0.4, 0.28, 18, 1, true), l.main, {
        p: [0, -0.06, 0],
      }),
      part(new THREE.CylinderGeometry(0.4, 0.43, 0.06, 18, 1, true), l.trim, {
        p: [0, -0.22, 0],
      }),
      part(ball(0.1), l.trim, { p: [0, 0.1, -0.2], s: [1.8, 0.9, 0.6] }),
    );
  if (l.outfit === "armor")
    torso.push(
      part(ball(0.19), l.metal, { p: [0, 0.26, 0.03], s: [1.1, 0.75, 0.85] }),
      ...[-1, 1].map((s) =>
        part(half(0.14), l.trim, {
          p: [s * 0.25, 0.32, 0],
          r: [0, 0, -s * 0.5],
        }),
      ),
      part(box(0.34, 0.5, 0.03), l.main, {
        p: [0, 0.02, -0.2],
        r: [0.2, 0, 0],
      }),
      part(new THREE.CylinderGeometry(0.2, 0.3, 0.2, 12, 1, true), l.dark, {
        p: [0, -0.05, 0],
      }),
    );
  if (l.outfit === "light")
    torso.push(
      part(box(0.16, 0.34, 0.03), l.trim, {
        p: [0, -0.1, 0.19],
        r: [-0.12, 0, 0],
      }),
      part(box(0.2, 0.46, 0.03), l.main, {
        p: [0, -0.12, -0.2],
        r: [0.2, 0, 0],
      }),
      part(new THREE.CylinderGeometry(0.2, 0.28, 0.14, 12, 1, true), l.dark, {
        p: [0, -0.02, 0],
      }),
    );
  const arm = (s: number) =>
    join([
      part(pill(0.068, 0.16), l.outfit === "light" ? l.skin : l.main, {
        p: [0, -0.1, 0],
      }),
      part(pill(0.062, 0.1), l.dark, { p: [0, -0.24, 0] }),
      part(torus(0.066, 0.02), l.trim, {
        p: [0, -0.18, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      part(ball(0.072), l.skin, { p: [0, -0.35, 0] }),
      ...(l.outfit === "armor"
        ? [part(ball(0.09), l.metal, { p: [s * 0.02, -0.02, 0] })]
        : []),
    ]);
  const leg = () =>
    join([
      part(pill(0.082, 0.14), l.outfit === "dress" ? l.skin : l.dark, {
        p: [0, -0.1, 0],
      }),
      part(cyl(0.085, 0.095, 0.2), l.dark, { p: [0, -0.27, 0] }),
      part(torus(0.09, 0.022), l.trim, {
        p: [0, -0.18, 0],
        r: [Math.PI / 2, 0, 0],
      }),
      part(ball(0.11), l.dark, { p: [0, -0.36, 0.045], s: [0.9, 0.55, 1.4] }),
    ]);
  return {
    dims: HERO_DIMS,
    scale: 1,
    outline: true,
    torso: join(torso),
    head: join([
      part(ball(0.35, 28, 20), l.skin, { p: [0, 0.3, 0], s: [1, 0.95, 0.96] }),
      ...hairParts(l),
      ...hatParts(l),
    ]),
    armL: arm(1),
    armR: arm(-1),
    legL: leg(),
    legR: leg(),
    weapon: w.main,
    offhand: w.off,
    face: faceTexture(
      l.eye,
      "#" + new THREE.Color(l.hair).multiplyScalar(0.6).getHexString(),
    ),
  };
}
