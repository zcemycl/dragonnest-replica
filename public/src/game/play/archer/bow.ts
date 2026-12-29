import { ARCHER_MOVES, BOW, SNIPER } from "@/constants";
import { sfx } from "../../audio";
import { tempo } from "../../debug";
import { cueHit } from "../../hits";
import { looseArrow } from "./arrows";
import { endSniper } from "../combat/buffs";
import { takeAim } from "../core/aim";
import { heroAlive } from "../core/state";
import { shake } from "../core/timing";
import type { GameHost } from "../host";
import type { Tint } from "../../types";
import { clamp, forward } from "../../util";

export function shooting(self: GameHost) {
  return !!self.bow && self.bow.t < 1;
}

export function drawBow(self: GameHost) {
  const hero = self.hero!;
  if (shooting(self)) return;
  self.dodged = null;
  takeAim(self);
  if (hero.playing && hero.clipName !== "Jump") hero.stop(); // the tail of a dodge gives way
  self.bow = { t: 0, loosed: false, hold: BOW.hold, since: 0 };
}

export function stepBow(self: GameHost, dt: number) {
  if (self.sniper) return stepSniperShot(self, dt);
  const hero = self.hero!,
    b = self.bow;
  if (!b) return;
  // a hit, a dodge, a win: whatever else she plays takes the arms back
  if (
    !heroAlive(self) ||
    self.ended ||
    (hero.playing && hero.clipName !== "Jump")
  ) {
    self.bow = null;
    return;
  }
  if (b.t >= 1) {
    b.hold -= dt;
    if (b.hold <= 0) self.bow = null;
    return;
  }
  const quick = performance.now() - self.click.at < BOW.shot * 1000;
  const pace =
    (quick ? self.click.pace : BOW.pace) * tempo.rate(ARCHER_MOVES.shot, b.t); // the speed set for it
  b.t = Math.min(1, b.t + (dt * pace) / BOW.shot);
  if (b.t >= BOW.loose && !b.loosed) {
    b.loosed = true;
    looseArrow(self, cueHit(ARCHER_MOVES.shot, "arrow"));
  }
}

export function stepSniperShot(self: GameHost, dt: number) {
  const hero = self.hero!,
    sniper = self.sniper!,
    { draw, snap, back, speed, size, life } = SNIPER,
    { loose } = BOW,
    down = self.mouse || self.keys.has("KeyJ");
  if (down) self.queued = true;
  // still sinking into the lunge, or something else has her
  if (!heroAlive(self) || self.ended || hero.playing || self.busy > 0) {
    self.bow = null;
    return;
  }
  const b = (self.bow ??= { t: 0, loosed: false, hold: 0, since: 0 });
  if (b.loosed) {
    b.since += dt;
    if (b.since < back) return;
    if (!sniper.left) {
      self.bow = null;
      endSniper(self); // the last arrow has gone
    } else self.bow = { t: 0, loosed: false, hold: 0, since: 0 };
    return;
  }
  b.since += dt;
  const was = b.t;
  b.t = loose * clamp((b.since - (draw - snap)) / snap);
  if (was < loose && b.t >= loose) sniperStomp(self);
  if (b.t < loose || down || !self.queued) return;
  self.queued = false;
  b.loosed = true;
  b.since = 0;
  sniper.left--;
  looseArrow(self, cueHit(ARCHER_MOVES.sniper, "arrow"), {
    speed,
    size,
    life,
    pierce: true,
    tint: SNIPER.tint as Tint,
  });
  self.ghosts.snap(SNIPER.tint as Tint, SNIPER.ghost);
  self.fx.ring(self.heroPos, 2, SNIPER.tint as Tint, 0.35);
  shake(self, 0.08);
}

export function sniperStomp(self: GameHost) {
  const fx = self.fx,
    front = forward(self.yaw, 1.3).add(self.heroPos).setY(0);
  fx.debris(front, 16, 7, 0x8a7c68);
  fx.debris(front, 8, 4, 0x5c5246);
  fx.puff(front, 8, 1.3, 0xc8b898);
  fx.decal("crack", front, 1.5, SNIPER.tint[1], 0.9);
  fx.ring(front, 1.8, SNIPER.tint as Tint, 0.25);
  sfx.boom(0.3);
  shake(self, 0.16);
}

export function armsAt(self: GameHost) {
  const b = self.bow;
  if (!b || !self.sniper) return b?.t ?? null;
  if (!b.loosed) return b.t;
  const { loose } = BOW,
    u = Math.min(1, b.since / SNIPER.back);
  return loose + (1 - loose) * (1 - (1 - u) ** 2);
}

export function stepSniperLook(self: GameHost, dt: number) {
  const b = self.bow,
    drawing = !!self.sniper && !!b && !b.loosed;
  self.hero!.tintBow(
    SNIPER.green,
    drawing ? clamp((b.since / SNIPER.draw) * 2) : 0, // it gathers while she waits
  );
  if (!self.sniper) return;
  const t = SNIPER.tint as Tint;
  if (Math.random() < dt * 14) self.fx.motes(self.heroPos, t, 1, 0.9, 1.6);
  if (Math.floor(self.time / 0.9) !== Math.floor((self.time - dt) / 0.9))
    self.fx.ring(self.heroPos, 1.4, t, 0.8);
}
