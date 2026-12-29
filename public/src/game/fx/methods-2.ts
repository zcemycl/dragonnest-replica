import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { TAU, rand } from "../util";
import type { Fx } from "./Fx";
import { burstMaterial } from "./helpers-1";
import { domeMaterial, boltMaterial } from "./helpers-2";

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
