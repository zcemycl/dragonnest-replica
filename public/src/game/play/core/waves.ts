import * as THREE from "three";
import { ARENAS } from "../../arenas";
import { sfx } from "../../audio";
import { Foe } from "../../foe";
import { type FoeKind, foeSpec } from "../../models";
import { HERO_HP, WAIT_MODEL, WAVE_HEAL, WAVES } from "../constants";
import { loadFoes } from "./lifecycle";
import { debugMode } from "./state";
import { after } from "./timing";
import type { GameHost } from "../host";
import { hud } from "../../store";
import { rand } from "../../util";
import { ARENA_RADIUS } from "../../world";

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

export function mayAttack(self: GameHost, f: Foe) {
  return (
    self.foes.reduce(
      (n, o) => n + (o !== f && o.alive && o.attacking ? 1 : 0),
      0,
    ) < 3
  );
}
