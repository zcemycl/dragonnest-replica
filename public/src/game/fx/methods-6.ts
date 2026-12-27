import * as THREE from "three";
import type { Tint } from "../types";
import { Shape } from "../particles";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { ringMaterial } from "./helpers-1";
import { PLANE } from "./helpers-2";

export function sparks(
  self: Fx,
  p: THREE.Vector3,
  t: Tint,
  n: number,
  speed: number,
  up = 0.5,
) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU),
      e = rand(-0.4, 1) * up * 2,
      s = speed * rand(0.35, 1),
      gem = i % 5 === 0;
    self.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      vx: Math.sin(a) * s,
      vy: e * s,
      vz: Math.cos(a) * s,
      life: rand(0.22, 0.65),
      size: gem ? rand(0.12, 0.26) : rand(0.1, 0.22),
      color: self.c.set(t[i % 3 ? 1 : 0]),
      gain: gem ? 1.3 : 2.1,
      drag: 3,
      gravity: 9,
      stretch: gem ? 0 : 0.06,
      spin: gem ? rand(-9, 9) : 0,
      shape: gem ? Shape.Shard : Shape.Spark,
    });
  }
}

export function puff(
  self: Fx,
  p: THREE.Vector3,
  n: number,
  size: number,
  color = 0xc8b898,
  speed = 3,
  alpha = 0.5,
) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU),
      s = speed * rand(0.4, 1);
    self.dust.emit({
      x: p.x + Math.sin(a) * 0.3,
      y: p.y + size * 0.22 + rand(0.1, 0.35),
      z: p.z + Math.cos(a) * 0.3,
      vx: Math.sin(a) * s,
      vy: rand(0.2, 1),
      vz: Math.cos(a) * s,
      life: rand(0.6, 1.2),
      size: size * rand(1.2, 1.7),
      sizeEnd: size * rand(1.7, 2.3),
      color: self.c.set(color),
      alpha: Math.min(1, alpha * 1.5),
      drag: 2.8,
      spin: rand(-0.6, 0.6),
      shape: Shape.Dust,
    });
  }
}

export function motes(
  self: Fx,
  p: THREE.Vector3,
  t: Tint,
  n: number,
  r: number,
  rise = 2,
) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU),
      d = r * Math.sqrt(Math.random());
    self.glow.emit({
      x: p.x + Math.sin(a) * d,
      y: p.y + rand(0.1, 1),
      z: p.z + Math.cos(a) * d,
      vy: rise * rand(0.4, 1.2),
      life: rand(0.4, 1),
      size: rand(0.1, 0.28),
      color: self.c.set(t[1]),
      gain: 2,
      drag: 0.6,
      shape: i % 4 ? Shape.Glow : Shape.Star,
    });
  }
}

export function torch(self: Fx, p: THREE.Vector3, t: Tint, size = 0.35) {
  for (let i = 0; i < 2; i++)
    self.fire.emit({
      x: p.x + rand(-0.04, 0.04),
      y: p.y,
      z: p.z + rand(-0.04, 0.04),
      vy: rand(1.2, 2.2),
      life: rand(0.18, 0.32),
      size: size * rand(0.8, 1.2),
      sizeEnd: size * 0.3,
      color: self.c.set(t[i ? 2 : 1]),
      gain: 1.3,
      drag: 2,
      rot: rand(-0.5, 0.5),
      shape: Shape.Fire,
    });
  self.glow.emit({
    x: p.x,
    y: p.y,
    z: p.z,
    life: 0.06,
    size: size * 1.1,
    color: self.c.set(t[0]),
    gain: 1.6,
    shape: Shape.Glow,
  });
  if (Math.random() < 0.3)
    self.glow.emit({
      x: p.x,
      y: p.y,
      z: p.z,
      vx: rand(-1, 1),
      vy: rand(1, 3),
      vz: rand(-1, 1),
      life: rand(0.3, 0.6),
      size: rand(0.05, 0.1),
      color: self.c.set(t[0]),
      gain: 2,
      drag: 1,
      gravity: -1,
      shape: Shape.Spark,
    });
}

export function sanctum(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  dur: number,
) {
  self.ring(p, r, t, 0.6);
  self.flash(p.clone().setY(0.3), t, r * 0.4);
  self.light(p, t[1], 24, 0.6);
  self.decal("rune", p, r, t[1], dur + 0.5, 0.35);
  self.meshFx(PLANE, ringMaterial(t), dur + 0.5, (k, m, u) => {
    m.position.set(p.x, 0.08, p.z);
    m.scale.setScalar(r * 2 * (0.6 + 0.4 * Math.min(1, k * 8)));
    u.uT.value = 0.5;
    u.uA.value = 1 - smooth(0.8, 1, k);
  });
}
