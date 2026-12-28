import * as THREE from "three";
import { ARENAS } from "../arenas";
import { foeSpec, type FoeKind } from "../models";
import { Foe } from "../foe";
import { ARENA_RADIUS } from "../world";
import { hud } from "../store";
import type { Hit, HitAnchor, Shape } from "@/types";
import { tempo } from "../debug";
import { debug } from "../debug-store";
import { ball, lay, middle, placeOn } from "../shapes";
import { MoveClock } from "../move-clock";
import { Flying, flightGhosts } from "../flight";
import { sfx } from "../audio";
import { clamp, forward, rand } from "../util";
import type { GameHost } from "./host";
import { Origin, WAIT_MODEL, HERO_HP, WAVE_HEAL, WAVES } from "./defs-1";
import { chest } from "./fn-5";
import { debugMode, loadFoes } from "./fn-1";
import { landingAt, landingSpot } from "./fn-6";
import { reaches } from "./fn-7";

export function spawn(self: GameHost, kinds: FoeKind[], near?: THREE.Vector3) {
  // A kind whose model is still on its way (a slow connection): hold the group until it lands, at most WAIT_MODEL, then go with primitives.
  const missing = [...new Set(kinds)].filter((k) => !self.specs.has(k));
  if (missing.length) {
    const run = self.spawnRun,
      world = self.world;
    self.waiting++;
    void Promise.race([
      loadFoes(self, missing),
      new Promise((r) => setTimeout(r, WAIT_MODEL)),
    ]).then(() => {
      if (run !== self.spawnRun || self.world !== world || !world) return;
      self.waiting--;
      for (const k of missing)
        if (!self.specs.has(k)) self.specs.set(k, foeSpec(k, world.def.foe));
      spawn(self, kinds, near);
    });
    return;
  }
  const base = near
    ? Math.atan2(near.x, near.z)
    : Math.atan2(-self.heroPos.x, -self.heroPos.z);
  kinds.forEach((k, i) => {
    const lead = k === "boss" && kinds.indexOf("boss") === i;
    const a = base + (lead ? 0 : ((i % 5) - 2) * 0.19 + rand(-0.06, 0.06)),
      d = lead ? 17 : ARENA_RADIUS - 1 - Math.floor(i / 5) * 1.6;
    after(self, k === "boss" ? 0.2 : i * 0.06, () => {
      const f = new Foe(
        k,
        self.specs.get(k)!,
        new THREE.Vector3(Math.sin(a) * d, 0.1, Math.cos(a) * d),
        self.power,
        hpMul(self),
      );
      f.immortal = debugMode(self);
      self.foes.push(f);
      self.world!.scene.add(f.rig.root);
    });
  });
}

export function summonAdds(self: GameHost, n: number) {
  spawn(self, pack(self, Array(n).fill("grunt")));
}

export function hpMul(_self: GameHost) {
  return hud.get().fight === "abyss" ? 2 : 1;
}

export function maxHp(self: GameHost) {
  return HERO_HP * hpMul(self);
}

export function pack(_self: GameHost, kinds: FoeKind[]) {
  return hud.get().fight === "abyss" ? [...kinds, ...kinds] : kinds;
}

export function nextWave(self: GameHost) {
  self.wave++;
  const boss = self.wave === WAVES.length - 1;
  spawn(self, pack(self, WAVES[self.wave]));
  const a = ARENAS[hud.get().arena];
  hud.set({
    wave: self.wave + 1,
    ...(self.wave > 0
      ? {
          notice: {
            id: ++self.ids,
            text: boss ? a.boss : `Wave ${self.wave + 1}`,
            sub: boss ? "Stay out of the red" : "They keep coming",
          },
        }
      : {}),
  });
  if (self.wave > 0) {
    self.hp = Math.min(maxHp(self), self.hp + WAVE_HEAL * hpMul(self));
    if (boss) sfx.foe("boss", "yell");
  }
  self.waveDelay = 1.5;
}

export function heroAlive(self: GameHost) {
  return self.hp > 0;
}

export function mayAttack(self: GameHost, f: Foe) {
  return (
    self.foes.reduce(
      (n, o) => n + (o !== f && o.alive && o.attacking ? 1 : 0),
      0,
    ) < 3
  );
}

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

export function hitFrom(self: GameHost, on: HitAnchor) {
  if (on === "body") return { p: self.heroPos.clone(), q: null };
  if (on === "spot")
    return { p: (self.landing ?? landingSpot(self, [0, 8])).clone(), q: null };
  const p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    held = self.hero?.weaponFrame(on, p, q);
  if (!p.lengthSq()) chest(self, p).add(forward(self.yaw, 0.9)); // no such weapon: at arm's length
  return { p, q: held ? q : null };
}

export function hitShape(self: GameHost, { type, on, shape }: Hit): Shape {
  const { p, q } = hitFrom(self, on);
  return q && type === "physical" && shape.kind !== "floor"
    ? placeOn(shape, p, q)
    : lay(shape, p, self.yaw);
}

export function flying(self: GameHost, h: Hit) {
  const { reach } = h.fly!,
    s = hitShape(self, h);
  return new Flying(
    h,
    s.kind === "floor" ? ball(middle(s), 0.25) : s,
    { pos: self.heroPos, yaw: self.yaw },
    h.on === "spot"
      ? (self.falls.get(h) ?? landingAt(self, reach))
      : typeof reach === "number"
        ? null
        : landingSpot(self, reach),
  );
}

export function hitGhosts(self: GameHost, h: Hit, frame: number) {
  if (!h.fly) return [{ shape: hitShape(self, h), fill: true }];
  const k = clamp((frame - h.f) / Math.max(1, (h.to ?? h.f) - h.f), 0, 1);
  return flightGhosts(
    () => flying(self, h),
    h.fly,
    k,
    (at) => self.foes.some((f) => f.alive && reaches(self, at, f)),
  );
}
