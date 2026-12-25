import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { ArenaDef, ClassDef, Look, WeaponKind } from "./types";
import type { SkinModel, SkinProfile } from "./skin";
import { TAU, canvasTexture } from "./util";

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

const ball = (r = 1, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
const half = (r = 1, k = 0.5) =>
  new THREE.SphereGeometry(r, 20, 12, 0, TAU, 0, Math.PI * k);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (a: number, b: number, h: number, n = 12) =>
  new THREE.CylinderGeometry(a, b, h, n);
const cone = (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, n);
const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 5, 10);
const torus = (r: number, t: number, arc = TAU) =>
  new THREE.TorusGeometry(r, t, 8, 28, arc);

function blade(profile: [number, number][], depth: number) {
  const s = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.02,
    bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

export interface Dims {
  hip: number;
  torso: number;
  shoulder: number;
  arm: number;
  leg: number;
  legGap: number;
}
export interface RigSpec {
  dims: Dims;
  scale: number;
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  armL: THREE.BufferGeometry;
  armR: THREE.BufferGeometry;
  legL: THREE.BufferGeometry;
  legR: THREE.BufferGeometry;
  weapon?: THREE.BufferGeometry;
  offhand?: THREE.BufferGeometry;
  face?: THREE.Texture;
  /** A skinned model to show instead of the primitives; the rig still poses it. */
  model?: SkinModel;
  /** How the rig's actions map onto the model's clips, when it isn't the Cleric. */
  skin?: SkinProfile;
  /** Fraction of the 'throw' action at which the missile leaves the hand, and the node it leaves from. */
  release?: { at: number; node: string };
  /** Seconds to get up off the floor. */
  riseTime?: number;
  outline: boolean;
}

/** Weapons are modelled point-up along +Y with the grip at the origin. */
export function weaponGeometry(
  kind: WeaponKind,
  l: Look,
): { main: THREE.BufferGeometry; off?: THREE.BufferGeometry } {
  const { metal, trim, dark, glow } = l;
  switch (kind) {
    case "greatsword":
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
    case "staff":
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
    case "bow":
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
    case "mace":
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
    case "cannon":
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
    case "chakram": {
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
    case "daggers": {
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
    case "lance":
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
    case "gauntlets": {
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
    case "katana":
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
}

/** Painted face on a transparent patch: two big anime eyes, brows, blush, mouth. */
function faceTexture(eye: string, brow: string) {
  return canvasTexture(256, (g, s) => {
    for (const x of [0.27, 0.73]) {
      g.save();
      g.translate(x * s, s * 0.46);
      const m = x < 0.5 ? 1 : -1;
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(0, 4, 30, 40, 0, 0, TAU);
      g.fill();
      const iris = g.createLinearGradient(0, -34, 0, 42);
      iris.addColorStop(0, "#141020");
      iris.addColorStop(0.45, eye);
      iris.addColorStop(1, "#ffffff");
      g.fillStyle = iris;
      g.beginPath();
      g.ellipse(m * 3, 6, 23, 36, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#120c1c";
      g.beginPath();
      g.ellipse(m * 3, 6, 10, 18, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(m * 3 - 8, -10, 8, 11, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(m * 3 + 9, 20, 4.5, 0, TAU);
      g.fill();
      g.strokeStyle = "#1c1220";
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      g.ellipse(0, 4, 32, 42, 0, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
      g.strokeStyle = brow;
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(-26, -58 + m * -5);
      g.quadraticCurveTo(0, -72, 26, -58 + m * 5);
      g.stroke();
      g.fillStyle = "rgba(255,90,90,.28)";
      g.beginPath();
      g.ellipse(-m * 14, 62, 20, 10, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.strokeStyle = "#8a3a34";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.arc(s / 2, s * 0.72, 12, 0.25, Math.PI - 0.25);
    g.stroke();
  });
}

function hairParts(l: Look): THREE.BufferGeometry[] {
  const c = l.hair,
    P: THREE.BufferGeometry[] = [
      part(half(0.4, 0.5), c, {
        p: [0, 0.33, -0.03],
        r: [-0.3, 0, 0],
        s: [1, 1.04, 1],
      }),
    ];
  for (let i = 0; i < 9; i++) {
    // fringe
    const a = (i - 4) * 0.29;
    P.push(
      part(cone(0.095, 0.3 + (i % 2) * 0.06, 5), c, {
        p: [0, 0.455 - Math.abs(i - 4) * 0.02, 0.318],
        r: [Math.PI - 0.2, 0, 0],
        s: [1, 1, 0.6],
      }).rotateY(a),
    );
  }
  for (const s of [-1, 1])
    P.push(
      part(pill(0.055, 0.2), c, {
        p: [s * 0.35, 0.28, 0.1],
        r: [0.1, 0, s * 0.1],
      }),
    );
  switch (l.hairStyle) {
    case "spiky":
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          e = 0.25 + (i / 16) * 1.2;
        P.push(
          part(cone(0.1, 0.3, 5), c, {
            p: [
              Math.sin(a) * Math.cos(e) * 0.36,
              0.36 + Math.sin(e) * 0.36,
              Math.cos(a) * Math.cos(e) * 0.36 - 0.08,
            ],
            r: [Math.cos(a) * (1.45 - e), 0, -Math.sin(a) * (1.45 - e)],
          }),
        );
      }
      break;
    case "long":
      for (let i = 0; i < 6; i++)
        P.push(
          part(pill(0.1, 0.52), c, {
            p: [(i - 2.5) * 0.115, 0.02, -0.27 + Math.abs(i - 2.5) * 0.035],
            r: [-0.12, 0, (i - 2.5) * 0.05],
          }),
        );
      break;
    case "twintail":
      for (const s of [-1, 1])
        P.push(
          part(ball(0.11), c, { p: [s * 0.38, 0.42, -0.1] }),
          part(pill(0.1, 0.34), c, {
            p: [s * 0.5, 0.16, -0.12],
            r: [0, 0, s * 0.35],
          }),
          part(cone(0.1, 0.34), c, {
            p: [s * 0.6, -0.16, -0.12],
            r: [Math.PI, 0, s * 0.15],
          }),
        );
      break;
    case "bob":
      P.push(part(ball(0.36), c, { p: [0, 0.22, -0.1], s: [1.06, 0.8, 0.85] }));
      break;
    case "bun":
      for (const s of [-1, 1])
        P.push(part(ball(0.15), c, { p: [s * 0.27, 0.64, -0.08] }));
      P.push(part(ball(0.33), c, { p: [0, 0.26, -0.1] }));
      break;
    case "ponytail":
      P.push(
        part(ball(0.09), l.trim, { p: [0, 0.52, -0.36] }),
        part(pill(0.1, 0.3), c, { p: [0, 0.38, -0.5], r: [0.7, 0, 0] }),
        part(cone(0.1, 0.5), c, {
          p: [0, 0.04, -0.58],
          r: [Math.PI - 0.1, 0, 0],
        }),
      );
      break;
  }
  return P;
}

function hatParts(l: Look): THREE.BufferGeometry[] {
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

export type FoeKind = "grunt" | "thrower" | "brute" | "boss";

/**
 * The goblin (art/characters/goblin): one model for the grunt, who rakes with its claws, and the thrower, who scoops up and
 * hurls a rock. Frame numbers are the clips' own, 30 fps (animate.py). Being launched plays the fall of LieDown, landing the rest of it.
 */
const GOBLIN_STRIDE = { WalkForward: 0.41, Run: 2.27 }; // animate.py prints these (STRIDE)
const goblinMoves = {
  hurt: "Stagger",
  air: ["LieDown", 5 / 30, 14 / 30],
  down: ["LieDown", 14 / 30, 1],
  rise: "GetUp",
  leap: ["Run", 0.38, 0.5],
} as const;
export const GOBLIN_MODEL = "models/goblin.glb";
export const GOBLIN: Record<"grunt" | "thrower", SkinProfile> = {
  grunt: {
    clips: {
      ...goblinMoves,
      windup: ["Hit", 0, 8 / 32],
      smash: ["Hit", 8 / 32, 1],
    },
    stride: GOBLIN_STRIDE,
    runAt: 1.8,
    height: 1.25,
  },
  thrower: {
    clips: {
      ...goblinMoves,
      windup: ["Throw", 0, 19 / 44],
      throw: ["Throw", 19 / 44, 1],
    },
    stride: GOBLIN_STRIDE,
    runAt: 1.8,
    height: 1.25,
  },
};
/** The rock leaves the hand at frame 24 of Throw, 5 frames into the 19-44 stretch the throw plays. */
export const GOBLIN_RELEASE = { at: 5 / 25, node: "Rock" };

// The brute is the pig monster (art/characters/pig). Slam: wind-up to frame 24, fists hit the ground at 28 of 48.
export const PIG_MODEL = "models/pig.glb";
export const PIG: SkinProfile = {
  clips: {
    hurt: "Stagger",
    air: ["LieDown", 5 / 30, 14 / 30],
    down: ["LieDown", 14 / 30, 1],
    rise: "GetUp",
    leap: "Leap",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
  },
  stride: { WalkForward: 0.62, Run: 1.96 }, // animate.py prints these (STRIDE)
  runAt: 2.2,
  height: 1.7, // x the brute body scale 1.45: about 2.5 tall
};

// The final boss is the ox monster (art/characters/ox). Its one wind-up (Slam to frame 24) leads into all three moves:
// the slam (fists hit at 28 of 48), the charge and the roar that brings the rocks down. Death holds its last frame.
export const OX_MODEL = "models/ox.glb";
export const OX: SkinProfile = {
  clips: {
    leap: "Leap",
    roar: "Roar",
    windup: ["Slam", 0, 24 / 48],
    smash: ["Slam", 24 / 48, 1],
    charge: "Charge",
    down: "Death",
  },
  stride: { WalkForward: 0.73, Run: 2.5 }, // animate.py prints these (STRIDE)
  runAt: 2.6,
  height: 1.7, // x the boss body scale 2.7: about 4.6 tall
};

export function foeSpec(kind: FoeKind, foe: ArenaDef["foe"]): RigSpec {
  const { skin, cloth, accent } = foe,
    bone = 0xe6dcc0,
    iron = 0x77787e,
    eye = 0xffd23a;
  if (kind === "grunt" || kind === "thrower") {
    const arm = () =>
      join([
        part(pill(0.065, 0.26), skin, { p: [0, -0.16, 0] }),
        part(cyl(0.085, 0.075, 0.13), accent, { p: [0, -0.22, 0] }),
        part(ball(0.09), skin, { p: [0, -0.38, 0] }),
      ]);
    const leg = () =>
      join([
        part(pill(0.085, 0.16), accent, { p: [0, -0.12, 0] }),
        part(ball(0.12), skin, { p: [0, -0.32, 0.05], s: [0.9, 0.5, 1.4] }),
      ]);
    const head = [
      part(ball(0.27), skin, { p: [0, 0.2, 0.03], s: [1.1, 0.92, 1] }),
      part(cone(0.07, 0.24, 6), skin, { p: [0, 0.16, 0.36], r: [1.75, 0, 0] }),
      part(box(0.3, 0.05, 0.06), accent, {
        p: [0, 0.28, 0.25],
        r: [0.2, 0, 0],
      }),
      part(box(0.2, 0.025, 0.05), 0x2a1210, { p: [0, 0.04, 0.26] }),
    ];
    for (const s of [-1, 1])
      head.push(
        part(cone(0.11, 0.4, 4), skin, {
          p: [s * 0.4, 0.26, -0.03],
          r: [0, 0, -s * 1.3],
          s: [1, 1, 0.4],
        }),
        part(ball(0.05, 8, 6), eye, { p: [s * 0.11, 0.22, 0.26] }),
        part(cone(0.022, 0.08, 4), bone, { p: [s * 0.07, 0.07, 0.28] }),
      );
    head.push(
      ...(kind === "grunt"
        ? [
            part(half(0.29, 0.42), iron, { p: [0, 0.24, 0] }),
            part(cone(0.05, 0.2, 6), bone, { p: [0, 0.6, 0] }),
          ]
        : [
            part(half(0.3, 0.5), cloth, {
              p: [0, 0.2, -0.04],
              r: [-0.4, 0, 0],
            }),
            part(cone(0.1, 0.28, 8), cloth, {
              p: [0, 0.5, -0.16],
              r: [-0.8, 0, 0],
            }),
          ]),
    );
    const pack =
      kind === "grunt"
        ? [
            part(box(0.3, 0.26, 0.18), accent, { p: [0, 0.26, -0.24] }),
            part(cyl(0.06, 0.06, 0.38), bone, {
              p: [0, 0.42, -0.24],
              r: [0, 0, Math.PI / 2],
            }),
          ]
        : [
            part(cyl(0.11, 0.09, 0.36), accent, {
              p: [0.06, 0.28, -0.22],
              r: [0, 0, 0.3],
            }),
          ];
    return {
      dims: {
        hip: 0.36,
        torso: 0.4,
        shoulder: 0.25,
        arm: 0.38,
        leg: 0.36,
        legGap: 0.12,
      },
      scale: kind === "grunt" ? 1.08 : 0.96,
      outline: false,
      torso: join([
        part(ball(0.22), skin, { p: [0, 0.18, 0], s: [1, 1.05, 0.9] }),
        part(cyl(0.19, 0.25, 0.28, 10), cloth, { p: [0, 0.2, 0] }),
        part(cyl(0.26, 0.26, 0.07, 10), accent, { p: [0, 0.06, 0] }),
        ...pack,
      ]),
      head: join(head),
      armL: arm(),
      armR: arm(),
      legL: leg(),
      legR: leg(),
      weapon:
        kind === "grunt"
          ? join([
              part(cyl(0.028, 0.03, 0.5), 0x5a4028, { p: [0, 0.1, 0] }),
              part(
                blade(
                  [
                    [0, 0.28],
                    [0.26, 0.16],
                    [0.32, 0.44],
                    [0.1, 0.56],
                    [0, 0.5],
                  ],
                  0.03,
                ),
                iron,
              ),
              part(box(0.1, 0.2, 0.1), accent, { p: [0, 0.4, 0] }),
            ])
          : join([
              part(ball(0.13), 0x2c2a30, { p: [0, 0.12, 0] }),
              part(cyl(0.02, 0.02, 0.1), 0xffa030, { p: [0, 0.28, 0] }),
            ]),
    };
  }
  const boss = kind === "boss";
  const arm = () =>
    join([
      part(pill(0.15, 0.3), skin, { p: [0, -0.18, 0] }),
      part(pill(0.17, 0.2), skin, { p: [0, -0.48, 0.03] }),
      part(cyl(0.2, 0.18, 0.24, 10), boss ? iron : accent, {
        p: [0, -0.48, 0.03],
      }),
      part(ball(0.19), skin, { p: [0, -0.74, 0.04] }),
      ...(boss
        ? [0, 1, 2].map((i) =>
            part(cone(0.06, 0.24, 5), bone, {
              p: [0, -0.4 - i * 0.07, -0.17],
              r: [-1.7, 0, 0],
            }),
          )
        : []),
    ]);
  const leg = () =>
    join([
      part(pill(0.17, 0.14), accent, { p: [0, -0.14, 0] }),
      part(ball(0.2), skin, { p: [0, -0.36, 0.06], s: [0.95, 0.55, 1.35] }),
    ]);
  const head = [
    part(ball(0.28), skin, { p: [0, 0.14, 0.08], s: [1.05, 0.95, 1.05] }),
    part(box(0.4, 0.18, 0.26), skin, { p: [0, 0, 0.22] }),
    part(box(0.36, 0.07, 0.1), accent, { p: [0, 0.24, 0.32], r: [0.35, 0, 0] }),
  ];
  for (const s of [-1, 1]) {
    head.push(
      part(ball(0.045, 8, 6), boss ? 0xff5a20 : eye, {
        p: [s * 0.13, 0.18, 0.35],
      }),
      part(cone(0.05, 0.22, 6), bone, {
        p: [s * 0.15, 0.14, 0.34],
        r: [0.25, 0, s * -0.15],
      }),
    );
    const n = boss ? 5 : 3; // curved horns, one cone per segment
    for (let i = 0; i < n; i++) {
      const a = i * 0.36;
      head.push(
        part(
          cyl(0.085 - (i + 1) * (0.075 / n), 0.095 - i * (0.075 / n), 0.19, 7),
          i % 2 ? 0xcabf9e : bone,
          {
            p: [
              s * (0.24 + Math.sin(a + 0.6) * 0.3),
              0.27 + (1 - Math.cos(a)) * 0.34 + i * 0.05,
              -0.02,
            ],
            r: [0, 0, -s * (1.25 - a)],
          },
        ),
      );
    }
  }
  const torso = [
    part(ball(0.48), skin, { p: [0, 0.42, 0], s: [1.15, 1, 0.9] }),
    part(ball(0.4), skin, { p: [0, 0.12, 0.06], s: [1.05, 0.85, 0.98] }),
    part(cyl(0.43, 0.46, 0.15, 14), accent, { p: [0, 0.0, 0] }),
    part(box(0.4, 0.46, 0.05), cloth, { p: [0, -0.22, 0.4], r: [-0.1, 0, 0] }),
    part(box(0.46, 0.46, 0.05), cloth, {
      p: [0, -0.22, -0.38],
      r: [0.1, 0, 0],
    }),
  ];
  for (let i = 0; i < 13; i++) {
    const a = -1.9 + (i / 12) * 3.8;
    torso.push(
      part(cone(0.13, boss ? 0.5 : 0.32, 5), cloth, {
        p: [Math.sin(a) * 0.42, 0.72, -Math.cos(a) * 0.3 - 0.02],
        r: [-Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1],
      }),
    );
  }
  if (boss)
    for (const s of [-1, 1])
      torso.push(
        part(half(0.27), iron, { p: [s * 0.56, 0.6, 0], r: [0, 0, -s * 0.5] }),
        ...[0, 1, 2].map((i) =>
          part(cone(0.07, 0.34, 5), bone, {
            p: [s * (0.56 + i * 0.11 - 0.04), 0.9 - i * 0.1, (i - 1) * 0.1],
            r: [0, 0, -s * (0.2 + i * 0.35)],
          }),
        ),
      );
  return {
    dims: {
      hip: 0.46,
      torso: 0.78,
      shoulder: 0.62,
      arm: 0.74,
      leg: 0.46,
      legGap: 0.24,
    },
    scale: boss ? 2.7 : 1.45,
    outline: boss,
    torso: join(torso),
    head: join(head),
    armL: arm(),
    armR: arm(),
    legL: leg(),
    legR: leg(),
    weapon: join([
      part(cyl(0.05, 0.06, 1), 0x4a3424, { p: [0, 0.2, 0] }),
      part(cyl(0.24, 0.13, 0.75, 8), boss ? iron : 0x6a4c30, {
        p: [0, 0.85, 0],
      }),
      ...Array.from({ length: 10 }, (_, i) =>
        part(cone(0.05, 0.2, 5), bone, {
          p: [
            Math.sin(i * 2.4) * 0.22,
            0.6 + i * 0.06,
            Math.cos(i * 2.4) * 0.22,
          ],
          r: [Math.cos(i * 2.4) * 1.57, 0, -Math.sin(i * 2.4) * 1.57],
        }),
      ),
    ]),
  };
}
