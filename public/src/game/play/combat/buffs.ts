import * as THREE from "three";
import { SNIPER } from "@/constants";
import { shieldHit } from "./defend";
import { interrupt } from "./interrupt";
import { knockFrom } from "./knock";
import { popOver } from "./pops";
import { chest } from "../core/timing";
import type { GameHost } from "../host";
import { rand } from "../../util";

export function raiseWard(self: GameHost, hits: number, secs: number) {
  endWard(self);
  self.parries = hits;
  self.wardT = secs;
  self.wardSign = self.fx.shieldSign(() =>
    chest(self).setY(self.heroPos.y + 2.15),
  );
}

export function endWard(self: GameHost) {
  self.parries = self.wardT = 0;
  self.wardSign?.end();
  self.wardSign = null;
}

export function setWard(self: GameHost, on: boolean) {
  const s = self.def.skills
    .flatMap((k) => k.steps)
    .find((k) => k.kind === "ward");
  if (on && s) raiseWard(self, s.n ?? 1, s.dur ?? 30);
  else endWard(self);
}

export function endSniper(self: GameHost) {
  if (!self.sniper) return;
  self.sniper = null;
  if (self.hero) self.hero.stance = null;
  const slot = self.def.skills.findIndex((s) => s.anim === SNIPER.clip);
  if (slot >= 0) self.cds[slot] = self.def.skills[slot].cd;
}

export function endGuard(self: GameHost) {
  self.guardT = 0;
  if (self.hero) self.hero.guard = false;
}

/** A buff that acts on a blow before the active skill does. `dmg` in, what gets through out; null: it took the hit. */
interface Buff {
  up(self: GameHost): boolean;
  hit(
    self: GameHost,
    dmg: number,
    from: THREE.Vector3,
    push: number,
  ): number | null;
  step(self: GameHost, dt: number): void;
}

/** Every hit, from anywhere, lands on the raised shield: no damage, no stagger, he only slides back a little. */
const shieldWall: Buff = {
  up: (self) => self.guardT > 0,
  hit(self, _dmg, from, push) {
    shieldHit(self);
    knockFrom(self, from, Math.min(push, 6) * 0.25);
    popOver(self, "Block", { dx: rand(-20, 20), color: "steel" });
    return null;
  },
  step(self, dt) {
    if (self.guardT > 0 && (self.guardT -= dt) <= 0) endGuard(self);
  },
};

/** A ward parries the hit: no damage, no stagger, but the parry cuts short the skill or attack he is in. */
const ward: Buff = {
  up: (self) => self.parries > 0,
  hit(self) {
    if (self.parryCd > 0) return null;
    self.parryCd = 0.35;
    if (!self.debugTools.lab) self.parries--; // debug mode's windows open: it doesn't wear out
    interrupt(self);
    shieldHit(self);
    popOver(self, self.parries ? `Parry ${self.parries}` : "Ward broken");
    self.wardSign?.pulse();
    if (!self.parries) endWard(self);
    if (self.hero!.hasClip("Parry")) self.hero!.skill("Parry", 0.43); // the shield comes up to take it
    return null;
  },
  step(self, dt) {
    self.parryCd -= dt;
    if (self.parries && !self.debugTools.lab && (self.wardT -= dt) <= 0)
      endWard(self);
  },
};

/** In the order they act. */
const BUFFS: readonly Buff[] = [shieldWall, ward];

export function throughBuffs(
  self: GameHost,
  dmg: number,
  from: THREE.Vector3,
  push: number,
): number | null {
  let left: number | null = dmg;
  for (const b of BUFFS)
    if (left !== null && b.up(self)) left = b.hit(self, left, from, push);
  return left;
}

export function stepBuffs(self: GameHost, dt: number) {
  for (const b of BUFFS) b.step(self, dt);
}
