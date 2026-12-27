import * as THREE from "three";
import type { Tint } from "../types";
import { Foe, type Reaction } from "../foe";
import { ARENA_RADIUS } from "../world";
import { XRAY_COLORS } from "@/constants";
import type { Reach } from "@/types";
import { hurtOf } from "../bodies";
import { throwOf } from "../effects";
import { clamp, forward, rand, wrapAngle } from "../util";
import type { GameHost } from "./host";
import { LAND } from "./defs-1";
import { POP_ROWS, LOOK } from "./defs-2";
import { faceView } from "./fn-27";
import { felled } from "./fn-9";
import { react } from "./fn-7";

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

export function powerOf(
  _self: GameHost,
  launch: number,
  push: number,
): 1 | 2 | 3 {
  return launch >= 9 || push >= 8 ? 3 : launch > 2 || push >= 5 ? 2 : 1;
}

export function popRow(self: GameHost, f: Foe) {
  const was = self.popped.get(f),
    row = was && self.time - was.at < POP_ROWS.gap ? was.row + 1 : 0;
  self.popped.set(f, { at: self.time, row });
  return row % POP_ROWS.max;
}

export function strikeFoe(
  self: GameHost,
  f: Foe,
  dmg: number,
  from: THREE.Vector3,
  launch: number,
  push: number,
  tint: Tint,
  power = powerOf(self, launch, push),
  thrown = throwOf(launch, push),
): Reaction {
  for (const shape of hurtOf(f.kind, f.pos, f.yaw))
    self.debugTools.xray.flash(shape, XRAY_COLORS.struck, 0.3);
  if (self.quiet) return "armor";
  const crit = Math.random() < 0.24,
    d = Math.round(dmg * rand(0.9, 1.12) * (crit ? 1.8 : 1)),
    wasAlive = f.alive;
  const re = f.hit(d, f.pos.x - from.x, f.pos.z - from.z, thrown, power);
  const c = f.center();
  self.fx.hit(
    c
      .clone()
      .add(
        new THREE.Vector3(rand(-0.3, 0.3), rand(-0.2, 0.4), rand(-0.3, 0.3)),
      ),
    tint,
    f.heavy ? 1.3 : 0.9,
  );
  const row = popRow(self, f);
  self.pops.push({
    p: c.clone().setY(c.y + 0.6),
    t: 0,
    text: String(d),
    crit,
    hostile: false,
    dx: (row % 2 ? 1 : -1) * rand(8, 22),
    row,
  });
  if (self.pops.length > 70) self.pops.shift();
  react(self, f, re, c, tint, power);
  self.combo++;
  self.comboT = 3.2;
  self.best = Math.max(self.best, self.combo);
  self.damage += d;
  if (self.cut <= 0 && !self.dimT)
    self.gauge = Math.min(100, self.gauge + 0.55);
  if (wasAlive && !f.alive) {
    self.kills++;
    self.gauge = Math.min(100, self.gauge + 2);
    if (f.kind === "boss") felled(self, f);
  }
  return re;
}
