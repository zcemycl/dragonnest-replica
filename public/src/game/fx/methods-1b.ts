import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { ringMaterial, shockMaterial } from "./helpers-1";
import { PLANE } from "./helpers-2";

export function ring(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  life = 0.5,
  y = 0.07,
) {
  const out = (k: number) => 1 - (1 - k) ** 2.6,
    spin = rand(TAU);
  self.meshFx(PLANE, ringMaterial(t), life, (k, m, u) => {
    m.position.set(p.x, p.y + y, p.z);
    m.scale.setScalar(r * 2);
    u.uT.value = out(k);
  });
  self.meshFx(vfxGeometry("shock"), shockMaterial(t), life, (k, m) => {
    const s = r * (0.14 + 0.86 * out(k));
    m.position.set(p.x, p.y + y - 0.04, p.z);
    m.rotation.y = spin + k * 0.5;
    m.scale.set(
      s,
      Math.min(1.9, r * 0.62) * smooth(-0.1, 0.2, k) * (1 - k * 0.45),
      s,
    );
  });
}
