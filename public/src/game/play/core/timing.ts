import * as THREE from "three";
import { debug } from "../../debug-store";
import { tempo } from "../../debug";
import { MoveClock } from "../../move-clock";
import type { GameHost } from "../host";
import type { Origin, Task } from "../types";
import { clamp } from "../../util";

export function shake(self: GameHost, v: number) {
  if (self.quiet) return;
  self.trauma = Math.min(1, self.trauma + v);
}

export function as<T>(self: GameHost, { owner, clock }: Origin, fn: () => T) {
  const o = self.owner,
    c = self.clock;
  self.owner = owner;
  self.clock = clock;
  try {
    return fn();
  } finally {
    self.owner = o;
    self.clock = c;
  }
}

export function detach<T>(self: GameHost, fn: () => T) {
  return as(self, { owner: 0, clock: self.clock }, fn);
}

export function after(self: GameHost, t: number, fn: () => void) {
  if (t > 0) self.timers.push({ t, fn, owner: self.owner, clock: self.clock });
  else fn();
}

export function startClock(
  self: GameHost,
  key: string,
  len: number,
  at?: () => number | null,
) {
  if (!key) return null;
  const { made } = debug.get();
  if (made[key] !== len) debug.set({ made: { ...made, [key]: len } });
  self.move = new MoveClock(key, len, tempo, at);
  self.clocks.push(self.move);
  return self.move;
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
