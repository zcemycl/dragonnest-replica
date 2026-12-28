import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { burstMaterial, energyMaterial } from "./helpers-1";
import { domeMaterial, boltMaterial, LANE } from "./helpers-2";

export function burst(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  life = 0.28,
) {
  const a = rand(TAU),
    b = rand(TAU);
  self.meshFx(
    vfxGeometry("burst"),
    burstMaterial(t),
    life,
    (_k, m) => {
      m.position.copy(p);
      m.rotation.set(a, b, 0);
      m.scale.setScalar(r);
    },
    5,
  );
}

export function dome(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  life = 0.5,
) {
  const a = rand(TAU);
  self.meshFx(vfxGeometry("dome"), domeMaterial(t), life * 1.25, (k, m) => {
    m.position.copy(p);
    m.rotation.y = a + k * 0.4;
    m.scale.setScalar(r * (0.2 + 0.8 * (1 - (1 - Math.min(1, k * 1.5)) ** 3)));
  });
}

export function pillar(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  h: number,
  t: Tint,
  life = 0.6,
) {
  const a = rand(TAU),
    wide = (k: number) => (k < 0.12 ? k / 0.12 : 1 - smooth(0.45, 1, k) * 0.8);
  self.meshFx(
    vfxGeometry("column"),
    energyMaterial(t, {
      tile: [3, Math.max(1, h / 7)],
      scroll: 2.6,
      top: 0.65,
      gain: 1.05,
    }),
    life,
    (k, m, u) => {
      const w = r * 0.8 * wide(k) + 0.001;
      m.position.set(p.x, 0, p.z);
      m.rotation.y = a + k * 1.6;
      m.scale.set(w, h * smooth(-0.05, 0.16, k), w);
      u.uA.value = 1 - smooth(0.55, 1, k);
    },
  );
  self.meshFx(
    vfxGeometry("ribbons"),
    energyMaterial(t, { cover: 0.7 }),
    life,
    (k, m) => {
      const w = r * (0.85 + k * 0.5);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = -a + k * 2.6;
      m.scale.set(w, h * 0.82, w);
    },
    5,
  );
}

export function bolt(
  self: Fx,
  p: THREE.Vector3,
  h: number,
  t: Tint,
  spread = 0.6,
  life = 0.22,
) {
  const name = (["bolt_0", "bolt_1", "bolt_2"] as const)[
      (Math.random() * 3) | 0
    ],
    x = rand(-spread, spread),
    z = rand(-spread, spread),
    a = rand(TAU),
    w = h * rand(0.75, 1.1);
  self.meshFx(
    vfxGeometry(name),
    boltMaterial(t),
    life,
    (_k, m) => {
      m.position.set(p.x + x, p.y, p.z + z);
      m.rotation.y = a;
      m.scale.set(w, h, w);
    },
    5,
  );
}

/** A bolt from one point to another, in any direction. */
export function fork(
  self: Fx,
  a: THREE.Vector3,
  b: THREE.Vector3,
  t: Tint,
  life = 0.22,
) {
  const name = (["bolt_0", "bolt_1", "bolt_2"] as const)[
      (Math.random() * 3) | 0
    ],
    way = b.clone().sub(a),
    len = way.length(),
    turn = new THREE.Quaternion()
      .setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          rand(TAU),
        ),
      ),
    w = len * rand(0.4, 0.6),
    from = a.clone();
  self.meshFx(
    vfxGeometry(name),
    boltMaterial(t),
    life,
    (_k, m) => {
      m.position.copy(from);
      m.quaternion.copy(turn);
      m.scale.set(w, len, w);
    },
    5,
  );
}

export function trail(
  self: Fx,
  a: THREE.Vector3,
  yaw: number,
  len: number,
  w: number,
  t: Tint,
  life = 0.9,
) {
  self.meshFx(
    LANE,
    energyMaterial(t, {
      tile: [0.8, Math.max(0.6, len / 7)],
      scroll: -0.5,
      top: 0.35,
      soft: -1,
    }),
    life,
    (k, m, u) => {
      m.position.set(a.x, 0.08, a.z);
      m.rotation.y = yaw;
      m.scale.set(
        w * (1 - k * 0.7),
        1,
        Math.max(0.01, len * smooth(0, 0.22, k)),
      );
      u.uA.value = 1.25 * (1 - k) ** 1.2;
    },
  );
}
