import * as THREE from "three";
import { Foe } from "../foe";
import { hud } from "../store";
import { XRAY_COLORS } from "@/constants";
import { hurtOf } from "../bodies";
import { throwOf } from "../effects";
import { sfx } from "../audio";
import { rand } from "../util";
import type { GameHost } from "./host";
import {
  BREAK_DMG,
  STAGGER_HITS,
  STAGGER_WINDOW,
  STAGGER_TIME,
} from "./defs-2";
import { acting } from "./fn-7";
import { after, heroAlive, shake } from "./fn-3";
import { chest, focusOn, slowmo } from "./fn-5";
import { debugMode } from "./fn-1";
import { endWard, interrupt, shieldHit, showering } from "./fn-8";
import { pushHud } from "./fn-26";

export function throughBuffs(self: GameHost, dmg: number): number | null {
  // a ward parries the hit: no damage, no stagger, but the parry cuts short the skill or attack he is in
  if (self.parries > 0) {
    if (self.parryCd > 0) return null;
    self.parryCd = 0.35;
    if (!self.debugTools.lab) self.parries--; // debug mode's windows open: it doesn't wear out
    interrupt(self);
    shieldHit(self);
    self.pops.push({
      p: chest(self).setY(self.heroPos.y + 1.9),
      t: 0,
      text: self.parries ? `Parry ${self.parries}` : "Ward broken",
      crit: false,
      hostile: false,
      dx: 0,
    });
    self.wardSign?.pulse();
    if (!self.parries) endWard(self);
    if (self.hero!.hasClip("Parry")) self.hero!.skill("Parry", 0.43); // the shield comes up to take it
    return null;
  }
  return dmg;
}

export function hurtHero(
  self: GameHost,
  dmg: number,
  from: THREE.Vector3,
  push: number,
  stops: boolean,
) {
  if (!heroAlive(self) || self.ended) return;
  // shield guard: every hit, from anywhere, lands on the raised shield; no damage, no stagger, he only slides back a little
  if (self.guardT > 0) {
    shieldHit(self);
    self.knock
      .copy(self.heroPos)
      .sub(from)
      .setY(0)
      .normalize()
      .multiplyScalar(Math.min(push, 6) * 0.25);
    self.pops.push({
      p: chest(self).setY(self.heroPos.y + 1.9),
      t: 0,
      text: "Block",
      crit: false,
      hostile: false,
      dx: rand(-20, 20),
      color: "steel",
    });
    return;
  }
  const left = throughBuffs(self, dmg);
  if (left === null) return;
  const d = Math.round(left * rand(0.9, 1.1));
  if (!debugMode(self)) self.hp -= d;
  const goesOn = acting(self) && !stops;
  const breaks =
    (!!self.sniper || showering(self)) && (self.endured += d) >= BREAK_DMG;
  self.combo = 0;
  sfx.hurt();
  shake(self, goesOn ? 0.2 : 0.45);
  for (const s of hurtOf("hero", self.heroPos, self.yaw))
    self.debugTools.xray.flash(s, XRAY_COLORS.struck, 0.25);
  self.post.kick(0.1, 0.22, 0xff1020);
  self.hero!.glow.uFlash.value = 0.8;
  self.pops.push({
    p: chest(self).setY(self.heroPos.y + 1.9),
    t: 0,
    text: `-${d}`,
    crit: false,
    hostile: true,
    dx: 0,
  });
  self.hitsTaken = self.hitsTaken.filter((t) => self.time - t < STAGGER_WINDOW);
  self.hitsTaken.push(self.time);
  if (
    (self.hitsTaken.length >= STAGGER_HITS || breaks) &&
    self.hero!.hasClip("Stagger")
  ) {
    // one hit too many: knocked off balance, whatever he was doing stops, and he can't act until he finds his feet
    self.hitsTaken = [];
    interrupt(self);
    self.hero!.skill("Stagger", STAGGER_TIME);
    self.knock
      .copy(self.heroPos)
      .sub(from)
      .setY(0)
      .normalize()
      .multiplyScalar(push * 1.6);
    self.busy = Math.max(self.busy, STAGGER_TIME);
    self.attackLock = STAGGER_TIME;
    shake(self, 0.6);
    self.pops.push({
      p: chest(self).setY(self.heroPos.y + 2.3),
      t: 0,
      text: "Staggered",
      crit: false,
      hostile: true,
      dx: 0,
      color: "amber",
    });
  } else if (!goesOn) {
    if (acting(self)) {
      interrupt(self);
      self.pops.push({
        p: chest(self).setY(self.heroPos.y + 2.3),
        t: 0,
        text: "Interrupted",
        crit: false,
        hostile: true,
        dx: 0,
        color: "amber",
      });
    }
    self.knock
      .copy(self.heroPos)
      .sub(from)
      .setY(0)
      .normalize()
      .multiplyScalar(push);
    self.hero!.stop();
    self.hero!.play("hurt", 0.45);
    self.busy = Math.max(self.busy, 0.3);
    self.attackLock = 0.3;
  }
  hud.set({ hurt: ++self.ids });
  if (self.hp <= 0) {
    self.hp = 0;
    self.ended = true;
    self.tasks = [];
    self.hero!.play("down", 1, true);
    slowmo(self, 1.2, 0.3);
    after(self, 1.1, () => {
      hud.set({ phase: "defeat" });
      pushHud(self);
      document.exitPointerLock?.();
    });
  }
}

export function felled(self: GameHost, f: Foe) {
  self.ended = true;
  slowmo(self, 1.5, 0.22);
  focusOn(self, f.center());
  self.post.kick(0.45, 0.6);
  self.fx.boom(f.center(), 6, self.def.tint);
  sfx.boom(2);
  self.safe = 9;
  for (const o of self.foes)
    if (o.alive)
      o.hit(99999, o.pos.x - f.pos.x, o.pos.z - f.pos.z, throwOf(9, 5));
  after(self, 1.5, () => {
    self.hero?.play("cheer", 9, true);
    sfx.win();
  });
  after(self, 2.7, () => {
    hud.set({ phase: "clear" });
    pushHud(self);
    document.exitPointerLock?.();
  });
}
