import * as THREE from "three";
import type { Look } from "../types";
import { ball, box, cone, cyl, half, part, torus } from "./part";

export function hatParts(l: Look): THREE.BufferGeometry[] {
  switch (l.hat) {
    case "witch":
      return [
        part(cyl(0.58, 0.6, 0.035, 24), l.main, {
          p: [0, 0.58, -0.04],
          r: [-0.14, 0, 0],
        }),
        part(cone(0.33, 0.6, 16), l.main, {
          p: [0, 0.88, -0.1],
          r: [-0.22, 0, 0],
        }),
        part(cone(0.1, 0.3, 8), l.main, {
          p: [0.05, 1.17, -0.26],
          r: [-1.1, 0, -0.5],
        }),
        part(cyl(0.31, 0.33, 0.08, 20), l.trim, {
          p: [0, 0.64, -0.05],
          r: [-0.18, 0, 0],
        }),
      ];
    case "beret":
      return [
        part(ball(0.36), l.dark, {
          p: [0.04, 0.63, -0.06],
          s: [1.08, 0.34, 1.08],
          r: [-0.1, 0, -0.14],
        }),
        part(cyl(0.34, 0.35, 0.07, 20), l.trim, {
          p: [0, 0.55, -0.02],
          r: [-0.12, 0, 0],
        }),
        part(ball(0.05), l.glow, { p: [0, 0.6, 0.32] }),
      ];
    case "circlet":
      return [
        part(torus(0.37, 0.025), l.metal, {
          p: [0, 0.48, 0],
          r: [Math.PI / 2 - 0.1, 0, 0],
        }),
        part(new THREE.OctahedronGeometry(0.07), l.glow, {
          p: [0, 0.52, 0.37],
        }),
        ...[-1, 1].map((s) =>
          part(cone(0.07, 0.3, 4), l.metal, {
            p: [s * 0.38, 0.6, 0],
            r: [0, 0, -s * 0.35],
            s: [0.5, 1, 1],
          }),
        ),
      ];
    case "goggles":
      return [
        part(torus(0.37, 0.035), l.dark, {
          p: [0, 0.54, 0],
          r: [Math.PI / 2 - 0.2, 0, 0],
        }),
        ...[-1, 1].flatMap((s) => [
          part(cyl(0.1, 0.1, 0.09, 16), l.metal, {
            p: [s * 0.12, 0.6, 0.32],
            r: [Math.PI / 2 - 0.45, 0, 0],
          }),
          part(cyl(0.075, 0.075, 0.1, 16), l.glow, {
            p: [s * 0.12, 0.605, 0.33],
            r: [Math.PI / 2 - 0.45, 0, 0],
          }),
        ]),
      ];
    case "ears":
      return [-1, 1].flatMap((s) => [
        part(cone(0.13, 0.44, 4), l.hair, {
          p: [s * 0.22, 0.82, -0.04],
          r: [0, 0.78, -s * 0.22],
        }),
        part(cone(0.075, 0.32, 4), 0xffe8e0, {
          p: [s * 0.22, 0.8, 0.02],
          r: [0, 0.78, -s * 0.22],
        }),
      ]);
    case "veil":
      return [
        part(torus(0.375, 0.03), l.trim, {
          p: [0, 0.5, 0],
          r: [Math.PI / 2 - 0.15, 0, 0],
        }),
        part(new THREE.OctahedronGeometry(0.06), l.glow, {
          p: [0, 0.54, 0.38],
        }),
        part(half(0.42, 0.5), l.main, { p: [0, 0.4, -0.1], r: [-0.95, 0, 0] }),
      ];
    case "scarf":
      return [
        part(torus(0.2, 0.085), l.trim, {
          p: [0, 0.0, 0],
          r: [Math.PI / 2, 0, 0],
        }),
        part(box(0.14, 0.72, 0.03), l.trim, {
          p: [0.12, -0.18, -0.36],
          r: [0.45, 0, 0.12],
        }),
        part(box(0.12, 0.6, 0.03), l.trim, {
          p: [-0.06, -0.14, -0.34],
          r: [0.6, 0, -0.1],
        }),
      ];
    case "leaf":
      return [
        ...[-1, 1].map((s) =>
          part(cone(0.07, 0.34, 4), l.skin, {
            p: [s * 0.46, 0.34, -0.04],
            r: [-0.2, 0, -s * 1.25],
            s: [1, 1, 0.5],
          }),
        ),
        part(ball(0.2), l.main, {
          p: [0.14, 0.68, 0.1],
          s: [1, 0.22, 0.55],
          r: [0.2, 0.4, -0.3],
        }),
        part(ball(0.16), l.glow, {
          p: [0.3, 0.62, 0.02],
          s: [1, 0.2, 0.5],
          r: [0, -0.4, -0.7],
        }),
      ];
    case "wings":
    case "none":
      return [];
  }
}
