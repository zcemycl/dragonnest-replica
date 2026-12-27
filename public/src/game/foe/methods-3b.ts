import { Foe } from "./Foe";

export function stepBody(self: Foe, real: number, dt: number, speed: number) {
  const airborne = self.pos.y > 0 || self.vel.y > 0;
  // juggled foes hang: lighter gravity and some air drag while alive and floating, so hits can keep them up
  const floating = self.alive && self.state === "air";
  if (airborne) {
    self.vel.y -= (floating ? 15 : 22) * real;
    if (floating) {
      const k = Math.exp(-1.6 * real);
      self.vel.x *= k;
      self.vel.z *= k;
    }
  }
  if (floating) self.airT += real;
  self.pos.addScaledVector(self.vel, real);
  if (self.pos.y <= 0) {
    self.pos.y = 0;
    if (self.vel.y < 0) self.vel.y = 0;
    const k = Math.exp(-7 * real);
    self.vel.x *= k;
    self.vel.z *= k;
  }
  if (self.state !== "enter") self.keepIn();
  if (self.spellT > 0) self.rig.glow.uRim.value.setRGB(0.25, 0.7, 1.3);
  else if (self.attacking) self.rig.glow.uRim.value.setRGB(1.1, 0.16, 0.06);
  else self.rig.glow.uRim.value.setRGB(0.2, 0.2, 0.24);
  // which way it is stepping, in its own terms (x to its left, z ahead), from where its feet took it this frame
  if (self.state === "move" && speed) {
    const mx = self.pos.x - self.was.x,
      mz = self.pos.z - self.was.z,
      m = Math.hypot(mx, mz) || 1,
      c = Math.cos(self.yaw),
      s = Math.sin(self.yaw);
    self.steps.x = (mx * c - mz * s) / m;
    self.steps.z = (mx * s + mz * c) / m;
  } else {
    self.steps.x = 0;
    self.steps.z = 1;
  }
  self.rig.update(dt, Math.abs(speed), self.pos.y, self.steps);
  self.sync();
}
