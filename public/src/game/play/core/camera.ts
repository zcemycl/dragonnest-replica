import * as THREE from "three";
import { CAM_AIR, LOOK, TILT } from "../constants";
import { view } from "./aim";
import type { GameHost } from "../host";
import { clamp, damp, rand, wrapAngle } from "../../util";

export function moveCamera(self: GameHost, dt: number) {
  if (self.keys.has("KeyQ")) turnView(self, dt * 2.2);
  if (self.keys.has("KeyE")) turnView(self, -dt * 2.2);
  self.camPitch += clamp(
    self.tilt - self.camPitch,
    -TILT.max * dt,
    TILT.max * dt,
  );
  const H = self.heroPos,
    high = Math.max(0, H.y - CAM_AIR.from);
  self.camDist = damp(
    self.camDist,
    (self.foes.some((f) => f.kind === "boss") ? 6.2 : 4.8) * self.zoom +
      Math.min(CAM_AIR.most, high * CAM_AIR.back),
    3,
    dt,
  );
  self.trauma = Math.max(0, self.trauma - dt * 1.9);
  self.camAt.x = damp(self.camAt.x, H.x, 10, dt);
  self.camAt.z = damp(self.camAt.z, H.z, 10, dt);
  self.camAt.y = damp(self.camAt.y, H.y * 0.6 + high * 0.4 + 1.45, 8, dt);
  const { eye, dir } = view(self);
  self.camPos.lerp(eye, 1 - Math.exp(-(self.time < 1.2 ? 4 : 22) * dt));
  self.look.copy(self.camPos).addScaledVector(dir, 10); // look along the aim, so the crosshair never lies
  const s = self.trauma * self.trauma * 0.42;
  self.camera.position
    .copy(self.camPos)
    .add(new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)));
  self.camera.lookAt(self.look);
  self.camera.rotateZ(rand(-s, s) * 0.08);
  const fov = 58 + self.post.blur * 22;
  if (Math.abs(fov - self.camera.fov) > 0.05) {
    self.camera.fov = fov;
    self.camera.updateProjectionMatrix();
  }
  if (self.post.blur < 0.03) self.center.set(0.5, 0.5);
}

export function orbitCamera(self: GameHost, dt: number) {
  const o = self.orb,
    H = self.heroPos;
  o.at.x = damp(o.at.x, H.x + o.pan.x, 8, dt);
  o.at.z = damp(o.at.z, H.z + o.pan.z, 8, dt);
  o.at.y = damp(o.at.y, H.y + 1 + o.pan.y, 6, dt);
  const c = Math.cos(o.pitch),
    d = o.dist;
  self.camera.position.set(
    o.at.x + Math.sin(o.yaw) * c * d,
    o.at.y + Math.sin(o.pitch) * d,
    o.at.z + Math.cos(o.yaw) * c * d,
  );
  self.camera.position.y = Math.max(
    self.camera.position.y,
    self.world!.height(self.camera.position.x, self.camera.position.z) + 0.15,
  );
  const s = self.trauma * self.trauma * 0.15;
  self.camera.position.add(
    new THREE.Vector3(rand(-s, s), rand(-s, s), rand(-s, s)),
  );
  self.camera.lookAt(o.at);
  self.center.set(0.5, 0.5);
}

export function followView(self: GameHost) {
  if (self.debugTools.lab) self.camYaw = wrapAngle(self.orb.yaw + Math.PI);
}

export function faceView(self: GameHost) {
  followView(self);
  self.yaw = self.anchor = self.camYaw;
  self.debugTools.turned();
}

export function orbitBy(self: GameHost, dx: number, dy: number) {
  const o = self.orb;
  o.moved += Math.abs(dx) + Math.abs(dy);
  o.yaw -= dx * 0.008;
  o.pitch = clamp(o.pitch + dy * 0.006, -0.25, 1.45);
}

export function panBy(self: GameHost, dx: number, dy: number) {
  const o = self.orb,
    k = 0.0022 * o.dist;
  o.pan.x -= Math.cos(o.yaw) * dx * k;
  o.pan.z += Math.sin(o.yaw) * dx * k;
  o.pan.y = clamp(o.pan.y + dy * k, -2, 6);
}

export function turnView(self: GameHost, by: number) {
  if (self.debugTools.lab) {
    self.orb.yaw += by;
    return faceView(self);
  }
  if (self.snipeAim) self.snipeAim.foe = null;
  if (self.rooted && !self.snipeAim) {
    const now = wrapAngle(self.camYaw - self.anchor),
      max = Math.max(LOOK.side, Math.abs(now));
    by = clamp(now + by, -max, max) - now;
  }
  self.camYaw += by;
}
