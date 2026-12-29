import * as THREE from "three";
import type { Reach } from "@/types";
import { LAND } from "../constants";
import type { GameHost } from "../host";
import { clamp, forward, wrapAngle } from "../../util";
import { ARENA_RADIUS } from "../../world";

export function reach(self: GameHost, range: number) {
  let best = Infinity;
  for (const f of self.foes) {
    const dx = f.pos.x - self.heroPos.x,
      dz = f.pos.z - self.heroPos.z,
      d = Math.hypot(dx, dz) - f.radius;
    if (
      f.alive &&
      d < range &&
      Math.abs(wrapAngle(Math.atan2(dx, dz) - self.yaw)) < 0.5
    )
      best = Math.min(best, d);
  }
  return best;
}

export function held(self: GameHost): number | null {
  if (self.stick) return Math.atan2(self.stick.x, self.stick.z);
  const k = self.keys,
    x =
      (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) -
      (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0),
    z =
      (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) -
      (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
  return x || z ? Math.atan2(x, z) : null;
}

export function spot(self: GameHost, range: number) {
  const d = self.aimed.clone().sub(self.heroPos).setY(0);
  return inside(self, d.clampLength(0, range).add(self.heroPos).setY(0));
}

export function landingSpot(
  self: GameHost,
  [near, far]: readonly [number, number],
) {
  const { heroPos: H } = self,
    ahead = forward(self.yaw),
    aim = self.aimed.clone().sub(H).setY(0),
    at = (d: THREE.Vector3) => {
      const way = d.length() > 0.05 ? d.clone().normalize() : ahead;
      return inside(
        self,
        H.clone()
          .addScaledVector(way, clamp(d.length(), near, far))
          .setY(0),
      );
    };
  if (aim.length() <= far) return at(aim);
  const foes = self.foes.filter((f) => f.alive);
  let best: THREE.Vector3 | null = null,
    most = 1,
    nearest = Infinity;
  for (const f of foes) {
    const d = f.pos.clone().sub(H).setY(0),
      away = d.length();
    if (away > far || d.dot(ahead) < away * LAND.cone) continue;
    const p = at(d),
      n = foes.filter(
        (o) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < LAND.crowd,
      ).length;
    if (n < most || (n === most && away >= nearest)) continue;
    best = p;
    most = n;
    nearest = away;
  }
  return best ?? at(aim);
}

export function landingAt(self: GameHost, reach: Reach) {
  return typeof reach === "number"
    ? inside(self, forward(self.yaw, reach).add(self.heroPos).setY(0))
    : landingSpot(self, reach);
}

export function inside(_self: GameHost, p: THREE.Vector3, pad = 0.6) {
  const r = Math.hypot(p.x, p.z),
    m = ARENA_RADIUS - pad;
  if (r > m) {
    p.x *= m / r;
    p.z *= m / r;
  }
  return p;
}
