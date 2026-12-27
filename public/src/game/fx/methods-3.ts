import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { smooth } from "../util";
import type { Fx } from "./Fx";
import { energyMaterial } from "./helpers-1";
import { discMaterial } from "./helpers-2";

export function vortex(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  dur: number,
) {
  const size = (k: number) =>
      smooth(0, 0.18, k) * (1 - smooth(0.9, 1, k)) + 0.001,
    up = 1.7;
  self.meshFx(
    vfxGeometry("vortex"),
    energyMaterial(t, {
      tile: [1, 1.2],
      scroll: 1.5,
      top: 0.06,
      loop: 1.6,
      soft: 0.25,
      cover: 0.9,
    }),
    dur,
    (k, m) => {
      const s = size(k);
      m.position.set(p.x, 0.06, p.z);
      m.rotation.y = -k * dur * 4.6;
      m.scale.set(r * s, (up / 0.323) * s, r * s);
    },
  );
  self.meshFx(
    vfxGeometry("disc"),
    discMaterial(t),
    dur,
    (k, m) => {
      m.position.set(p.x, up, p.z);
      m.rotation.set(0.42, 0, 0.22);
      m.scale.setScalar(2.5 * size(k) * (1 + Math.sin(k * 50) * 0.03));
    },
    5,
  );
  const core = new THREE.MeshBasicMaterial({
      color: new THREE.Color(t[2]).multiplyScalar(0.05),
      fog: false,
    }),
    ball = new THREE.Mesh(vfxGeometry("core"), core);
  self.add(
    ball,
    dur,
    (k) => {
      ball.position.set(p.x, up, p.z);
      ball.scale.setScalar(1.55 * size(k));
    },
    [core],
  );
  const rocks = self.orbit(16);
  let age = 0;
  self.add(
    rocks.g,
    dur,
    (k, dt) => {
      // loose stones spiral in and are swallowed
      age += dt;
      const s = size(k);
      for (let i = 0; i < 16; i++) {
        const q = (age * 0.75 + i * 0.213) % 1,
          d = r * 0.95 * (1 - q) ** 0.8,
          a = i * 2.4 - age * (3 + q * 9);
        rocks.set(i, (o) => {
          o.position.set(
            p.x + Math.cos(a) * d,
            up * q ** 2.2 + 0.1,
            p.z + Math.sin(a) * d,
          );
          o.rotation.set(a * 2, a, q * 9);
          o.scale.setScalar(
            (0.16 + 0.2 * ((i * 0.37) % 1)) * s * (1 - q * 0.8),
          );
        });
      }
    },
    [rocks.mat],
  );
}

export function orbit(self: Fx, n: number) {
  const mat = self.solid(self.earth);
  return {
    mat,
    ...self.scatter(
      ["chunk_0", "chunk_1", "chunk_2", "chunk_3"],
      n,
      mat,
      false,
    ),
  };
}

export function tornado(
  self: Fx,
  at: () => THREE.Vector3,
  r: number,
  h: number,
  t: Tint,
  dur: number,
) {
  const size = (k: number) =>
    smooth(0, 0.14, k) * (1 - smooth(0.82, 1, k)) + 0.001;
  let a = 0;
  self.meshFx(
    vfxGeometry("tornado"),
    energyMaterial(t, {
      tile: [1.2, 1.1],
      scroll: 0.9,
      top: 0.22,
      loop: 1.1,
      soft: 0.45,
      cover: 0.85,
    }),
    dur,
    (k, m, _u, dt) => {
      a -= dt * 9;
      const e = size(k);
      m.position.copy(at());
      m.rotation.y = a;
      m.scale.set(r * 1.15 * e, h * e, r * 1.15 * e);
    },
  );
  const rocks = self.orbit(18);
  let age = 0;
  self.add(
    rocks.g,
    dur,
    (k, dt) => {
      age += dt;
      const p = at(),
        e = size(k);
      for (let i = 0; i < 18; i++) {
        const q = (age * 0.45 + i * 0.137) % 1,
          b = i * 2.1 - age * (9 - q * 3),
          d = r * (0.45 + 0.95 * q ** 1.3) * e;
        rocks.set(i, (o) => {
          o.position.set(
            p.x + Math.cos(b) * d,
            0.2 + q * h * 0.95,
            p.z + Math.sin(b) * d,
          );
          o.rotation.set(b, b * 1.7, i);
          o.scale.setScalar(
            (0.16 + 0.26 * ((i * 0.37) % 1)) * e * (1 - smooth(0.8, 1, q)),
          );
        });
      }
    },
    [rocks.mat],
  );
}
