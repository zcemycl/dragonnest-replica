import * as THREE from "three";
import { Foe } from "../../foe";
import { LOOK, SHOULDER, SNIPE_DOWN, TILT } from "../constants";
import type { GameHost } from "../host";
import { clamp, forward, smooth, wrapAngle } from "../../util";

export function tiltView(self: GameHost, dx: number, dy: number, now: number) {
  const s = self.swipe,
    fade = Math.exp(-Math.max(0, now - s.at) / 80);
  s.at = now;
  s.x = s.x * fade + Math.abs(dx);
  s.y = s.y * fade + Math.abs(dy);
  const want =
    self.tilt + dy * TILT.step * smooth(0.35, 0.8, s.y / (s.x + 0.001));
  // Never far ahead of the view, so it stops when the mouse stops.
  self.tilt = clamp(
    clamp(want, self.camPitch - 0.05, self.camPitch + 0.05),
    -LOOK.up,
    self.snipeAim ? SNIPE_DOWN : LOOK.down,
  );
  if (self.snipeAim && dy) self.snipeAim.foe = null; // the player aims now
}

export function view(self: GameHost) {
  const side = self.debugTools.lab ? 0 : SHOULDER,
    p = self.camPitch,
    d = self.camDist,
    c = Math.cos(p);
  const dir = new THREE.Vector3(
      Math.sin(self.camYaw) * c,
      -Math.sin(p),
      Math.cos(self.camYaw) * c,
    ),
    eye = forward(self.camYaw - Math.PI / 2, d * side)
      .add(self.camAt)
      .addScaledVector(dir, -d);
  eye.y = Math.max(eye.y, self.world!.height(eye.x, eye.z) + 0.35);
  return { eye, dir };
}

export function aim(self: GameHost, pad = 0.1) {
  const { eye, dir } = view(self),
    flat = Math.hypot(dir.x, dir.z),
    past =
      ((self.heroPos.x - eye.x) * dir.x + (self.heroPos.z - eye.z) * dir.z) /
      (flat * flat);
  let t = dir.y < -0.01 ? Math.min(45, -eye.y / dir.y) : 45,
    foe: Foe | undefined;
  t = Math.max(t, past + 1);
  for (const f of self.foes) {
    if (!f.alive) continue;
    const dx = f.pos.x - eye.x,
      dz = f.pos.z - eye.z,
      at = (dx * dir.x + dz * dir.z) / (flat * flat),
      y = eye.y + dir.y * at - f.pos.y;
    if (
      at > past &&
      at < t + f.radius &&
      Math.abs(dx * dir.z - dz * dir.x) / flat < f.radius + pad &&
      y > -0.5 &&
      y < f.rig.spec.scale * 1.5 + pad
    ) {
      t = at;
      foe = f;
    }
  }
  return { point: eye.addScaledVector(dir, t), foe };
}

export function lookAtFoe(self: GameHost, f: Foe) {
  if (self.debugTools.lab) return;
  const { eye } = view(self), // over her shoulder, so not the way she herself sees it
    dx = f.pos.x - eye.x,
    dz = f.pos.z - eye.z,
    y = f.pos.y + f.rig.spec.scale * 0.8;
  self.camYaw = Math.atan2(dx, dz);
  self.tilt = clamp(
    Math.atan2(eye.y - y, Math.hypot(dx, dz)),
    -LOOK.up,
    SNIPE_DOWN,
  );
}

export function takeAim(self: GameHost) {
  const p = self.aimed.copy(aim(self, 0.4).point),
    dx = p.x - self.heroPos.x,
    dz = p.z - self.heroPos.z;
  self.yaw =
    self.camYaw + clamp(wrapAngle(Math.atan2(dx, dz) - self.camYaw), -0.6, 0.6);
}
