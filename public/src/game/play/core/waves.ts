import * as THREE from "three";
import { ARENAS } from "../../arenas";
import { sfx } from "../../audio";
import { Foe } from "../../foe";
import { type FoeKind, foeSpec } from "../../models";
import {
  HERO_HP,
  TRAIL_WAVES,
  WAIT_MODEL,
  WAVE_HEAL,
  WAVES,
} from "../constants";
import { loadFoes } from "./lifecycle";
import { debugMode } from "./state";
import { after } from "./timing";
import type { GameHost } from "../host";
import { hud } from "../../store";
import { rand } from "../../util";
import { ARENA_RADIUS, BOUNDS, ZONES } from "../../world";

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
  // on the trail they burst out of the trees round the clearing you are in
  const zone = self.world!.def.mist
    ? ZONES[Math.max(0, Math.min(self.wave, ZONES.length - 1))]
    : null;
  kinds.forEach((k, i) => {
    const lead = k === "boss" && kinds.indexOf("boss") === i;
    let from: THREE.Vector3,
      toward = new THREE.Vector3();
    if (zone) {
      // all round, but not from the way you came in (0 is up the trail)
      const a = lead ? 0 : rand(-2.3, 2.3),
        d = lead ? zone.r * 0.55 : zone.r + rand(0.5, 2.5);
      from = new THREE.Vector3(
        zone.x + Math.sin(a) * d,
        0.1,
        zone.z + Math.cos(a) * d,
      );
      toward = lead
        ? self.heroPos.clone()
        : new THREE.Vector3(zone.x, 0, zone.z);
    } else {
      const a = base + (lead ? 0 : ((i % 5) - 2) * 0.19 + rand(-0.06, 0.06)),
        d = lead ? 17 : ARENA_RADIUS - 1 - Math.floor(i / 5) * 1.6;
      from = new THREE.Vector3(Math.sin(a) * d, 0.1, Math.cos(a) * d);
    }
    after(self, k === "boss" ? 0.2 : i * 0.06, () => {
      const f = new Foe(
        k,
        self.specs.get(k)!,
        from,
        self.power,
        hpMul(self),
        toward,
      );
      f.immortal = debugMode(self);
      self.foes.push(f);
      self.world!.scene.add(f.rig.root);
    });
  });
}

/** The fight's groups of monsters; the last has the boss. */
export function wavesOf(arena: { mist?: boolean }) {
  return arena.mist ? TRAIL_WAVES : WAVES;
}

export function summonAdds(self: GameHost, n: number) {
  if (self.scene) return; // the preview shows only those already standing there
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
  const a = ARENAS[hud.get().arena],
    waves = wavesOf(a),
    boss = self.wave === waves.length - 1;
  spawn(self, pack(self, waves[self.wave]));
  hud.set({
    wave: self.wave + 1,
    ...(self.wave > 0 || a.mist
      ? {
          notice: {
            id: ++self.ids,
            text: boss ? a.boss : a.mist ? "Ambush!" : `Wave ${self.wave + 1}`,
            sub: boss
              ? "Stay out of the red"
              : a.mist
                ? "Something moves in the trees"
                : "They keep coming",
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

/**
 * The trail: the mist holds you in a clearing until its monsters are dead, and the next ones wait
 * until you walk into theirs.
 */
export function stepTrail(self: GameHost) {
  const busy = self.waiting > 0 || self.foes.some((f) => f.alive),
    at = busy ? self.wave : self.wave + 1,
    zone = ZONES[at],
    gate = at < ZONES.length - 1 ? zone.z + zone.r - 1 : Infinity;
  if (gate > BOUNDS.gate && self.wave >= 0)
    hud.set({
      notice: {
        id: ++self.ids,
        text: "The mist parts",
        sub: "Follow the trail deeper",
      },
    });
  BOUNDS.gate = gate;
  if (busy || self.timers.length || !zone) return;
  const H = self.heroPos;
  if (Math.hypot(H.x - zone.x, H.z - zone.z) < zone.r - 3) nextWave(self);
}

export function mayAttack(self: GameHost, f: Foe) {
  return (
    self.foes.reduce(
      (n, o) => n + (o !== f && o.alive && o.attacking ? 1 : 0),
      0,
    ) < 3
  );
}
