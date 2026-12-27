import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { smooth } from "../util";
import type { Fx } from "./Fx";
import { energyMaterial, petalMaterial } from "./helpers-1";

export function beam(
  self: Fx,
  aim: () => { p: THREE.Vector3; yaw: number },
  r: number,
  len: number,
  t: Tint,
  dur: number,
) {
  const from = self.live.length;
  const on = (k: number) =>
    smooth(0, 0.06, k) * (1 - smooth(0.88, 1, k)) + 0.001;
  let spin = 0;
  const follow = (m: THREE.Mesh, dt: number, rate: number) => {
    const a = aim();
    m.position.copy(a.p);
    m.rotation.set(0, a.yaw, 0, "YXZ");
    spin += dt * rate;
    m.rotateZ(spin);
  };
  self.meshFx(
    self.beamGeo,
    energyMaterial(t, {
      tile: [3, len / 8],
      scroll: 3.4,
      top: 0.1,
      gain: 1.05,
      cover: 0.9,
    }),
    dur,
    (k, m, _u, dt) => {
      follow(m, dt, 3);
      const w = r * 0.78 * on(k) * (1 + Math.sin(k * 130) * 0.07);
      m.scale.set(w, w, len * smooth(0, 0.08, k) + 0.01);
    },
  );
  self.meshFx(
    self.beamRibbons,
    energyMaterial(t, { loop: 2.2, cover: 0.7 }),
    dur,
    (k, m, _u, dt) => {
      follow(m, dt, -2);
      const w = r * 1.05 * on(k);
      m.scale.set(w, w, len * 0.5 * smooth(0, 0.1, k) + 0.01);
    },
    5,
  );
  self.meshFx(
    vfxGeometry("muzzle"),
    petalMaterial(t),
    dur,
    (k, m, _u, dt) => {
      follow(m, dt, 1.5);
      m.scale.setScalar(r * 1.35 * on(k) * (1 + Math.sin(k * 90) * 0.08));
    },
    5,
  );
  const mine = self.live.slice(from);
  return () => {
    for (const l of mine) if (l.life - l.t > 0.15) l.life = (l.t + 0.15) / 1;
  };
}
