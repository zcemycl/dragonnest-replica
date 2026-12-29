import * as THREE from "three";
import { Shape } from "../particles";
import { rand } from "../util";
import { World } from "./World";

export function ambient(self: World, dt: number, f: THREE.Vector3) {
  const c = self.tmp,
    x = f.x + rand(-15, 15),
    z = f.z + rand(-15, 15);
  const often = (rate: number) => Math.random() < rate * dt;
  switch (self.def.ambient) {
    case "wisps":
      if (often(12))
        self.motes.emit({
          x,
          y: rand(0.2, 2.6),
          z,
          vx: rand(-0.25, 0.25),
          vy: rand(0.05, 0.3),
          vz: rand(-0.25, 0.25),
          life: 5,
          size: 0.11,
          sizeEnd: 0.03,
          color: c.set(Math.random() < 0.7 ? 0x66ffd8 : 0xc8ff7a),
          gain: 2.6,
        });
      break;
    case "pollen":
      if (often(16))
        self.motes.emit({
          x,
          y: rand(0.3, 4),
          z,
          vx: 0.5,
          vy: rand(-0.1, 0.3),
          vz: 0.3,
          life: 5,
          size: 0.07,
          sizeEnd: 0.05,
          color: c.set(0xfff2a0),
          gain: 1.6,
        });
      break;
    case "leaves":
      if (often(22))
        self.leaves.emit({
          x,
          y: rand(3, 9),
          z,
          vx: rand(0.6, 1.8),
          vy: rand(-1.4, -0.7),
          vz: rand(-0.6, 0.6),
          life: 6,
          size: 0.2,
          sizeEnd: 0.18,
          color: c.set([0xe8781c, 0xf4b030, 0xc84018][(Math.random() * 3) | 0]),
          spin: rand(-4, 4),
          shape: Shape.Leaf,
        });
      break;
    case "fireflies":
      if (often(14))
        self.motes.emit({
          x,
          y: rand(0.3, 3),
          z,
          vx: rand(-0.4, 0.4),
          vy: rand(-0.1, 0.4),
          vz: rand(-0.4, 0.4),
          life: 4,
          size: 0.13,
          sizeEnd: 0.06,
          color: c.set(Math.random() < 0.5 ? 0xb07aff : 0x6ad8ff),
          gain: 3,
        });
      break;
    case "embers":
      if (often(45))
        self.motes.emit({
          x,
          y: 0.1,
          z,
          vx: rand(-0.4, 0.9),
          vy: rand(0.8, 2.4),
          vz: rand(-0.4, 0.4),
          life: 3.5,
          size: 0.09,
          sizeEnd: 0.02,
          color: c.set(0xff6a1e),
          gain: 4,
        });
      break;
    case "snow":
      if (often(75))
        self.leaves.emit({
          x,
          y: rand(5, 9),
          z,
          vx: rand(0.3, 1.4),
          vy: rand(-2, -1.2),
          vz: rand(-0.4, 0.4),
          life: 4.5,
          size: 0.1,
          sizeEnd: 0.09,
          color: c.set(0xffffff),
          shape: Shape.Glow,
          alpha: 0.95,
        });
      break;
  }
  for (const p of self.fires)
    if (often(26))
      self.motes.emit({
        x: p.x + rand(-0.3, 0.3),
        y: 0.3,
        z: p.z + rand(-0.3, 0.3),
        vy: rand(1.4, 2.6),
        life: rand(0.4, 0.9),
        size: rand(0.5, 0.9),
        sizeEnd: 0.1,
        color: c.set(Math.random() < 0.4 ? 0xffc040 : 0xff5a14),
        gain: 1.2,
        shape: Shape.Smoke,
        alpha: 0.8,
      });
}

export function dispose(self: World) {
  self.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.userData.shared) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m))
        if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
  self.sun.shadow.map?.dispose();
}
