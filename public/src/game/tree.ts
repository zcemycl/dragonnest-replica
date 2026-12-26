import * as THREE from "three";
import { LOBBY } from "@/constants";
import { CROWN, leaves } from "./leaves";
import { join } from "./models";
import { TAU, fbm2, lerp, noise2 } from "./util";

type P3 = readonly [number, number, number];

/** A bent, tapering branch through these points. */
function limb(points: P3[], from: number, to: number, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    ),
    rows = 18,
    cols = 9,
    g = new THREE.TubeGeometry(curve, rows, 1, cols),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    [dark, light] = LOBBY.bark.map((c) => new THREE.Color(c)),
    mid = new THREE.Vector3(),
    v = new THREE.Vector3(),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / (cols + 1)),
      k = row / rows,
      a = ((i % (cols + 1)) / cols) * TAU;
    curve.getPointAt(k, mid);
    const groove =
        0.86 +
        0.28 * noise2(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + k * 2.2),
      root = flare * Math.exp(-k * 9) * (1 + 0.55 * Math.sin(a * 5 + 1));
    v.fromBufferAttribute(p, i)
      .sub(mid)
      .multiplyScalar((lerp(from, to, Math.pow(k, 0.7)) + root) * groove)
      .add(mid);
    p.setXYZ(i, v.x, v.y, v.z);
    c.copy(dark)
      .lerp(
        light,
        fbm2(Math.cos(a) * 3 + 5, k * 9 + Math.sin(a) * 3) * 0.7 +
          (groove - 0.86) * 1.2,
      )
      .toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

function trunk() {
  // boughs leave the trunk at different heights, dip, then climb into the crown
  const boughs = CROWN.slice(0, 9).map(([x, y, z], i) => {
    const from = 1.3 + ((i * 5) % 9) * 0.09,
      side = i % 2 ? 0.16 : -0.12;
    return limb(
      [
        [0.05, from, 0.02],
        [x * 0.28 + side, lerp(from, y, 0.22), z * 0.35],
        [x * 0.6 - side, lerp(from, y, 0.62), z * 0.6 + side],
        [x * 0.9, y, z * 0.9],
      ],
      0.135 - (i % 3) * 0.03,
      0.025,
    );
  });
  const mesh = new THREE.Mesh(
    join([
      limb(
        [
          [-0.1, -0.15, 0],
          [0.06, 0.6, 0.04],
          [-0.04, 1.2, 0],
          [0.16, 1.95, 0.02],
          [0.1, 3.2, 0],
        ],
        0.29,
        0.13,
        0.3,
      ),
      ...boughs,
    ]),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The lobby's tree, its foot at the origin. */
export const tree = () => new THREE.Group().add(trunk(), leaves());
