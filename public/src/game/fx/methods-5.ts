import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { crystalMaterial, posed, ghostMaterial } from "./helpers-2";

export function spikes(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  n: number,
  t: Tint,
  rocky = false,
  size = 1,
) {
  const mat: THREE.Material = rocky
    ? self.solid(self.earth)
    : crystalMaterial(t);
  if (!rocky) mat.depthWrite = true;
  const set = self.scatter(
    rocky
      ? ["rock_0", "rock_1", "rock_2"]
      : ["crystal_0", "crystal_1", "crystal_2"],
    n,
    mat,
  );
  set.g.position.set(p.x, 0, p.z);
  const items = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + rand(0.4),
      d = r * rand(0.5, 0.97),
      lean = rand(0.25, 0.62);
    return {
      x: Math.sin(a) * d,
      z: Math.cos(a) * d,
      rx: Math.cos(a) * lean,
      rz: -Math.sin(a) * lean,
      ry: rand(TAU),
      s: rand(0.8, 2.2) * (rocky ? 0.85 : 0.95) * size,
      d: (d / r) * 0.12,
    };
  });
  const life = rocky ? 1.5 : 1.2;
  self.add(
    set.g,
    life,
    (k, dt) => {
      if (mat instanceof THREE.ShaderMaterial) {
        mat.uniforms.uT.value = k;
        mat.uniforms.uTime.value += dt;
      }
      items.forEach((it, i) => {
        const up = smooth(it.d, it.d + 0.08, k),
          e =
            up *
              (1 + 0.18 * Math.sin(Math.min(1, (k - it.d) / 0.2) * Math.PI)) *
              (1 - smooth(0.76, 1, k)) +
            0.001;
        set.set(i, (o) => {
          o.position.set(it.x, 0, it.z);
          o.rotation.set(it.rx, it.ry, it.rz);
          o.scale.set(e * it.s * 0.95, e * it.s * 1.35, e * it.s * 0.95);
        });
      });
    },
    [mat],
  );
  if (!rocky) return;
  const slab = self.solid(self.earth),
    m = new THREE.Mesh(vfxGeometry("crater"), slab),
    s = r * 0.8;
  m.castShadow = m.receiveShadow = true;
  m.rotation.y = rand(TAU);
  self.add(
    m,
    life + 0.8,
    (k) => {
      const e = smooth(0, 0.06, k) * (1 - smooth(0.78, 1, k));
      m.position.set(p.x, -0.5 * (1 - e), p.z);
      m.scale.set(
        s * (0.8 + 0.2 * smooth(0, 0.1, k)),
        Math.min(3, s * 0.75) * (e + 0.001),
        s * (0.8 + 0.2 * smooth(0, 0.1, k)),
      );
    },
    [slab],
  );
}

export function debris(
  self: Fx,
  p: THREE.Vector3,
  n: number,
  power: number,
  color?: number,
) {
  const mat = self.solid(color ?? self.earth),
    set = self.scatter(["chunk_0", "chunk_1", "chunk_2", "chunk_3"], n, mat);
  const items = Array.from({ length: n }, () => {
    const a = rand(TAU),
      s = power * rand(0.3, 1);
    return {
      p: new THREE.Vector3(
        p.x + Math.sin(a) * 0.8,
        0.2,
        p.z + Math.cos(a) * 0.8,
      ),
      v: new THREE.Vector3(
        Math.sin(a) * s * 0.6,
        power * rand(0.6, 1.3),
        Math.cos(a) * s * 0.6,
      ),
      s: rand(0.18, 0.72),
      r: rand(TAU),
      w: rand(-9, 9),
    };
  });
  self.add(
    set.g,
    1.6,
    (k, dt) => {
      const e = 1 - smooth(0.78, 1, k);
      items.forEach((it, i) => {
        it.v.y -= 24 * dt;
        it.p.addScaledVector(it.v, dt);
        it.r += it.w * dt;
        if (it.p.y < 0.12) {
          it.p.y = 0.12;
          if (it.v.y < -6) self.puff(it.p, 1, 0.9, undefined, 0.6, 0.3);
          it.v.multiplyScalar(0.4);
          it.v.y = Math.abs(it.v.y);
          it.w *= 0.5;
        }
        set.set(i, (o) => {
          o.position.copy(it.p);
          o.rotation.set(it.r, i, it.r * 0.7);
          o.scale.setScalar(it.s * e + 0.001);
        });
      });
    },
    [mat],
  );
}

export function ghost(self: Fx, source: THREE.Object3D, t: Tint, life = 0.45) {
  const mat = ghostMaterial(t),
    g = new THREE.Group(),
    geos: THREE.BufferGeometry[] = [];
  source.updateWorldMatrix(true, true);
  source.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.noGhost || !o.visible) return;
    const m = new THREE.Mesh(
      o instanceof THREE.SkinnedMesh ? posed(o, geos) : o.geometry,
      mat,
    );
    m.matrixAutoUpdate = false;
    m.matrix.copy(o.matrixWorld);
    m.frustumCulled = false;
    g.add(m);
  });
  self.add(
    g,
    life,
    (k) => {
      mat.uniforms.uA.value = (1 - k) * 0.8;
    },
    [mat, ...geos],
  );
}
