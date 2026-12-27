import * as THREE from "three";
import { Foe } from "./Foe";

export function drag(
  self: Foe,
  to: THREE.Vector3,
  force: number,
  dt: number,
  lift = 0,
) {
  if (!self.alive || self.kind === "boss") return;
  const k = self.heavy ? 0.45 : 1,
    dx = to.x - self.pos.x,
    dz = to.z - self.pos.z,
    d = Math.hypot(dx, dz) || 1;
  const s = Math.min(force * k * dt, d);
  self.pos.x += (dx / d) * s + (-dz / d) * s * 0.5;
  self.pos.z += (dz / d) * s + (dx / d) * s * 0.5;
  if (lift && !self.heavy) {
    if (self.state !== "air") {
      self.go("air");
      self.rig.play("air", 1.4, true);
    }
    self.landed = false;
    self.vel.set(0, (lift - self.pos.y) * 4, 0);
  }
}
