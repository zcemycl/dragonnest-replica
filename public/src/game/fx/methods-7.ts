import * as THREE from "three";
import type { Tint } from "../types";
import { Shape } from "../particles";
import { vfxGeometry } from "../vfx";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { energyMaterial } from "./helpers-1";

export function shieldSign(self: Fx, p: () => THREE.Vector3) {
  const sh = (k: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.2 * k, 0.22 * k);
    s.lineTo(0.2 * k, 0.22 * k);
    s.lineTo(0.2 * k, 0.02 * k);
    s.quadraticCurveTo(0.18 * k, -0.18 * k, 0, -0.28 * k);
    s.quadraticCurveTo(-0.18 * k, -0.18 * k, -0.2 * k, 0.02 * k);
    s.closePath();
    return new THREE.ShapeGeometry(s, 8);
  };
  const rim = new THREE.MeshBasicMaterial({
      color: 0xf0c050,
      transparent: true,
      depthWrite: false,
    }),
    face = new THREE.MeshBasicMaterial({
      color: 0x2e5cc8,
      transparent: true,
      depthWrite: false,
    });
  const g = new THREE.Group(),
    mats = [rim, face];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, z: number) => {
    const o = new THREE.Mesh(geo, m);
    o.position.z = z;
    o.renderOrder = 6;
    g.add(o);
  };
  add(sh(1.12), rim, 0);
  add(sh(0.92), face, 0.002);
  add(new THREE.PlaneGeometry(0.05, 0.3).translate(0, -0.01, 0), rim, 0.004);
  add(new THREE.PlaneGeometry(0.22, 0.05).translate(0, 0.05, 0), rim, 0.004);
  let pulse = 0,
    ending = -1,
    t = 0;
  const l = self.add(
    g,
    Infinity, // until end()
    (_k, dt) => {
      t += dt;
      pulse = Math.max(0, pulse - dt * 3);
      const c = p(),
        fade =
          ending < 0 ? Math.min(1, t * 4) : Math.max(0, 1 - (t - ending) * 3);
      g.position.set(c.x, c.y + Math.sin(t * 2.4) * 0.05, c.z);
      g.scale.setScalar((0.9 + pulse * 0.5) * (0.6 + 0.4 * Math.min(1, t * 4)));
      if (self.camera) g.quaternion.copy(self.camera.quaternion);
      for (const m of mats) m.opacity = 0.92 * fade;
      face.color.setHex(pulse > 0.05 ? 0x9cc4ff : 0x2e5cc8);
    },
    mats,
  );
  return {
    live: l,
    pulse: () => {
      pulse = 1;
    },
    end: () => {
      if (ending < 0) {
        ending = t;
        l.life = l.t + 0.4;
      }
    },
  };
}

export function redCrosses(self: Fx, p: () => THREE.Vector3, n = 6, dur = 1.1) {
  const geo = [
    new THREE.BoxGeometry(0.06, 0.22, 0.02),
    new THREE.BoxGeometry(0.16, 0.06, 0.02),
  ];
  for (let i = 0; i < n; i++) {
    const delay = (i / n) * dur * 0.6,
      life = rand(0.7, 1),
      dx = rand(-0.45, 0.45),
      dz = rand(-0.45, 0.45),
      dy = rand(0.1, 0.5),
      size = rand(1.1, 1.6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe8202e,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }); // solid red: additive turns pink against the sky
    const g = new THREE.Group();
    for (const b of geo) {
      const m = new THREE.Mesh(b, mat);
      m.renderOrder = 6;
      g.add(m);
    }
    g.scale.setScalar(size);
    const total = delay + life;
    self.add(
      g,
      total,
      (k) => {
        const t = k * total - delay,
          u = Math.max(0, t / life),
          c = p();
        g.visible = t >= 0;
        g.position.set(c.x + dx, c.y + dy + u * 0.45, c.z + dz);
        mat.opacity = Math.min(1, u * 5) * (1 - smooth(0.55, 1, u)) * 0.85;
        if (self.camera) g.quaternion.copy(self.camera.quaternion); // always faces the camera
      },
      [mat],
    );
  }
}

export function rise(
  self: Fx,
  p: THREE.Vector3,
  t: Tint,
  len = 1.1,
  w = 0.03,
  speed = 7,
) {
  const life = rand(0.7, 1.1),
    a = rand(TAU),
    top = speed * life;
  self.meshFx(
    vfxGeometry("column"),
    energyMaterial(t, { tile: [1, 1], scroll: 3, top: 0.4, gain: 1.1 }),
    life,
    (k, m, u) => {
      m.position.set(p.x, top * k * k * 0.6 + top * k * 0.4 - len * 0.5, p.z);
      m.rotation.y = a;
      m.scale.set(w, len * (0.6 + 0.4 * Math.min(1, k * 5)), w);
      u.uA.value = Math.min(1, k * 6) * (1 - smooth(0.5, 1, k));
    },
    5,
  );
  self.glow.emit({
    x: p.x,
    y: 0.15,
    z: p.z,
    vy: rand(1.5, 3),
    life: rand(0.4, 0.8),
    size: rand(0.12, 0.25),
    color: self.c.set(t[0]),
    gain: 2,
    drag: 0.4,
    shape: Shape.Star,
  });
}
