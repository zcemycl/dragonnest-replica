import * as THREE from "three";
import type { ArenaDef } from "../types";
import { join, part } from "../models";
import { clamp, fbm2, noise2, seeded, smooth } from "../util";

export function rockGeometry(
  seed: number,
  detail: number,
  light: number,
  dark: number,
  moss?: number,
) {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  const a = new THREE.Color(dark),
    b = new THREE.Color(light),
    m = new THREE.Color(moss ?? light),
    t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k =
      0.72 + fbm2(x * 1.6 + seed + z * 0.7, y * 1.6 - z * 1.3 + seed) * 0.62;
    p.setXYZ(i, x * k, y * k, z * k);
    t.copy(a).lerp(
      b,
      clamp(y * 0.4 + 0.5 + (noise2(x * 5 + seed, z * 5 + y * 4) - 0.5) * 0.7),
    );
    if (moss !== undefined)
      t.lerp(m, smooth(0.45, 0.8, y + noise2(x * 4, z * 4) * 0.3 - 0.1) * 0.8);
    t.toArray(c, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

export function treeGeometry(
  kind: ArenaDef["tree"],
  seed: number,
): THREE.BufferGeometry {
  const r = seeded(seed),
    P: THREE.BufferGeometry[] = [],
    R = (a: number, b: number) => a + (b - a) * r();
  const bark =
    kind === "dead" ? 0x3a3040 : kind === "pine" ? 0x4a3c38 : 0x5c4632;
  const limb = (
    x: number,
    y: number,
    z: number,
    ax: number,
    az: number,
    len: number,
    w: number,
    depth: number,
  ) => {
    const dir = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(ax, 0, az),
    );
    P.push(
      part(new THREE.CylinderGeometry(w * 0.6, w, len, 6), bark, {
        p: [
          x + dir.x * len * 0.5,
          y + dir.y * len * 0.5,
          z + dir.z * len * 0.5,
        ],
        r: [ax, 0, az],
      }),
    );
    const e = [
      x + dir.x * len * 0.95,
      y + dir.y * len * 0.95,
      z + dir.z * len * 0.95,
    ] as const;
    if (depth > 0)
      for (let i = 0; i < 3; i++)
        limb(
          e[0],
          e[1],
          e[2],
          ax + R(-0.9, 0.9),
          az + R(-0.9, 0.9),
          len * 0.68,
          w * 0.58,
          depth - 1,
        );
    return e;
  };
  if (kind === "dead")
    limb(0, 0, 0, R(-0.15, 0.15), R(-0.15, 0.15), 2.3, 0.3, 3);
  else if (kind === "pine") {
    P.push(
      part(new THREE.CylinderGeometry(0.14, 0.26, 2, 7), bark, {
        p: [0, 1, 0],
      }),
    );
    for (let i = 0; i < 5; i++) {
      const s = 1.75 - i * 0.31;
      P.push(
        part(new THREE.ConeGeometry(s, 1.7, 9), 0x2f5348, {
          p: [0, 1.9 + i * 1.02, 0],
          r: [0, i, 0],
        }),
        part(new THREE.ConeGeometry(s * 0.86, 1.1, 9), 0xe4eef4, {
          p: [0, 2.27 + i * 1.02, 0],
          r: [0, i, 0],
        }),
      );
    }
  } else {
    const tones =
      kind === "oak"
        ? [0x4c7a26, 0x64942e, 0x86b43c]
        : [0xc8641c, 0xe8902a, 0xf6b83c];
    const e = limb(0, 0, 0, R(-0.12, 0.12), R(-0.12, 0.12), 2.5, 0.34, 0);
    for (let i = 0; i < 4; i++)
      limb(e[0], e[1] - 0.3, e[2], R(-1, 1), R(-1, 1), 1.4, 0.15, 0);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        d = i < 2 ? 0 : R(0.8, 1.9),
        y = 3.1 + R(0, 1.8) - d * 0.25,
        s = R(0.75, 1.3);
      const b = new THREE.IcosahedronGeometry(1, 2),
        bp = b.attributes.position;
      for (let j = 0; j < bp.count; j++) {
        const k =
          0.78 +
          noise2(bp.getX(j) * 3 + i * 7, bp.getY(j) * 3 + bp.getZ(j) * 2) *
            0.45;
        bp.setXYZ(j, bp.getX(j) * k, bp.getY(j) * k, bp.getZ(j) * k);
      }
      P.push(
        part(
          b,
          tones[clamp(Math.floor((y - 2.6) / 0.8 + R(-0.4, 0.4)), 0, 2)],
          { p: [Math.sin(a) * d, y, Math.cos(a) * d], s: [s, s * 0.8, s] },
        ),
      );
    }
  }
  return join(P);
}

export function grassGeometry() {
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      d = 0.04 + (i % 4) * 0.1,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d,
      w = 0.032,
      px = Math.cos(a * 2.3) * w,
      pz = Math.sin(a * 2.3) * w,
      h = 0.7 + ((i * 37) % 10) * 0.05;
    const lx = Math.sin(a) * 0.12,
      lz = Math.cos(a) * 0.12;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, h, z + lz);
    uv.push(0, 0, 1, 0, 0.5, 1);
    for (let j = 0; j < 3; j++) nor.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
