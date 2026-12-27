import * as THREE from "three";
import { Foe } from "../foe";
import type { Hit, Tick } from "@/types";
import { onWeapon } from "../hits";
import { openZone } from "../zone";
import { clamp, forward, lerp, smooth, wrapAngle } from "../util";
import type { GameHost } from "./host";
import { Task, Go } from "./defs-1";
import { LOOK, TILT, SNIPE_DOWN, SHOULDER } from "./defs-2";
import { detach, hitShape } from "./fn-3";
import { letGo } from "./fn-4";
import { reaches } from "./fn-7";

export function keepStriking(
  self: GameHost,
  hit: Hit,
  { every, secs, moves }: Tick,
  go: Go,
  at = moves || hit.fly ? undefined : hitShape(self, hit),
  seen = new Set<Foe>(),
) {
  const start = () => {
    const zone =
      !hit.fly && (hit.look || hit.inside)
        ? openZone(
            self.fx,
            hit,
            () => at ?? hitShape(self, hit),
            self.def.tint,
            secs,
            moves,
          )
        : null;
    const end = () => {
      zone?.end();
      letGo(self, hit);
    };
    if (moves && zone) self.onInterrupt.push(zone.end);
    let t = every,
      left = Math.ceil(secs / every - 1e-6);
    run(
      self,
      secs,
      (_k, dt) => {
        if (go.over && !at) return end();
        zone?.step(dt, self.foes);
        if ((t += dt) < every || !left) return;
        t -= every;
        left--;
        self.due.push({ hit, go, seen, at });
        seen = new Set();
      },
      end,
    );
  };
  if (at) detach(self, start);
  else start();
}

export function followHits(self: GameHost) {
  const go = self.go,
    next = go?.left[0];
  if (!next || next.type !== "physical" || !onWeapon(next)) return;
  const shape = hitShape(self, next);
  for (const f of self.foes)
    if (f.alive && reaches(self, shape, f)) go.touched.add(f);
}

export function run(
  self: GameHost,
  dur: number,
  fn: Task["fn"],
  end?: () => void,
) {
  self.tasks.push({
    t: 0,
    dur,
    fn,
    end,
    owner: self.owner,
    clock: self.clock,
  });
}

export function hitstop(self: GameHost, s: number) {
  if (self.quiet) return;
  self.stop = Math.max(self.stop, s);
}

export function slowmo(self: GameHost, s: number, k: number) {
  self.slowT = s;
  self.slow = k;
}

export function focusOn(self: GameHost, p: THREE.Vector3) {
  const v = p.clone().project(self.camera);
  if (v.z < 1)
    self.center.set(
      clamp(v.x * 0.5 + 0.5, 0.1, 0.9),
      clamp(v.y * 0.5 + 0.5, 0.15, 0.85),
    );
}

export function chest(self: GameHost, out = new THREE.Vector3()) {
  return out.copy(self.heroPos).setY(self.heroPos.y + 0.85);
}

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
  const w = self.wide,
    side = self.debugTools.lab ? 0 : SHOULDER * (1 - w),
    p = lerp(self.camPitch, Math.max(self.camPitch, 0.22), w),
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
