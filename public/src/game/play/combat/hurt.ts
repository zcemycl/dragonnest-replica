import * as THREE from "three";
import { XRAY_COLORS } from "@/constants";
import { sfx } from "../../audio";
import { hurtOf } from "../../bodies";
import { throwOf } from "../../effects";
import { Foe } from "../../foe";
import { throughBuffs } from "./buffs";
import { interrupt } from "./interrupt";
import { knockFrom } from "./knock";
import { popOver } from "./pops";
import {
  BREAK_DMG,
  STAGGER_HITS,
  STAGGER_TIME,
  STAGGER_WINDOW,
} from "../constants";
import { pushHud } from "../core/overlay";
import { acting, debugMode, heroAlive, showering } from "../core/state";
import { after, focusOn, shake, slowmo } from "../core/timing";
import type { GameHost } from "../host";
import { hud } from "../../store";
import { rand } from "../../util";

export function hurtHero(
  self: GameHost,
  dmg: number,
  from: THREE.Vector3,
  push: number,
  stops: boolean,
) {
  if (!heroAlive(self) || self.ended) return;
  if (self.scene) {
    // the scene preview: you feel the blow, and lose nothing
    sfx.hurt();
    shake(self, 0.45);
    self.post.kick(0.1, 0.22, 0xff1020);
    hud.set({ hurt: ++self.ids });
    return;
  }
  const left = throughBuffs(self, dmg, from, push);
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
  popOver(self, `-${d}`, { hostile: true });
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
    knockFrom(self, from, push * 1.6);
    self.busy = Math.max(self.busy, STAGGER_TIME);
    self.attackLock = STAGGER_TIME;
    shake(self, 0.6);
    popOver(self, "Staggered", { up: 2.3, hostile: true, color: "amber" });
  } else if (!goesOn) {
    if (acting(self)) {
      interrupt(self);
      popOver(self, "Interrupted", { up: 2.3, hostile: true, color: "amber" });
    }
    knockFrom(self, from, push);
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
  sfx.boom(2, false);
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
