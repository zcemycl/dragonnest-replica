import * as THREE from "three";
import type { Tint } from "../types";
import { Shape } from "../particles";
import { clamp, forward, rand } from "../util";
import type { Fx } from "./Fx";

export function boom(self: Fx, p: THREE.Vector3, r: number, t: Tint) {
  const q = self.v.copy(p).clone();
  q.y = Math.max(0.6, p.y);
  self.blast(q, r * 0.62, t);
  self.burst(q, r * 1.15, t);
  self.flash(q, t, Math.min(3, r * 0.7));
  self.sparks(q, t, 16 + r * 5, 8 + r * 2.4, 0.8);
  self.puff(p, Math.round(4 + r * 1.5), r * 0.55, 0xb8a890, r * 2.2, 0.36);
  self.ring(p, r * 1.35, t, 0.55);
  self.light(q, t[1], 8 + r * 3);
}

export function dashDust(self: Fx, p: THREE.Vector3, yaw: number, t: Tint) {
  const f = forward(yaw, 1, self.v);
  for (let i = 0; i < 3; i++)
    self.glow.emit({
      x: p.x + rand(-0.5, 0.5),
      y: rand(0.1, 1.5),
      z: p.z + rand(-0.5, 0.5),
      vx: -f.x * 7,
      vy: rand(1),
      vz: -f.z * 7,
      life: rand(0.2, 0.5),
      size: rand(0.1, 0.22),
      color: self.c.set(t[1]),
      gain: 2,
      drag: 2,
      stretch: 0.09,
      shape: Shape.Spark,
    });
  self.puff(p, 1, 0.9, 0xd0c4a8, 1.2, clamp(0.3));
}
