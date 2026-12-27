import type { Tint } from "../types";
import { hud } from "../store";
import { BOW, DODGE_SHOT, SNIPER } from "@/constants";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { after, as, heroAlive, shake, startClock } from "./fn-3";
import { endSniper } from "./fn-8";
import { looseArrow } from "./fn-14";
import { run, takeAim } from "./fn-5";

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
  b.t = Math.min(
    1,
    b.t + (dt * (quick ? self.click.pace : BOW.pace)) / BOW.shot,
  );
  if (b.t >= BOW.loose && !b.loosed) {
    b.loosed = true;
    looseArrow(self);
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
  looseArrow(self, {
    dmg: sniper.dmg,
    speed,
    size,
    life,
    pierce: true,
    tint: SNIPER.tint as Tint,
    float: true,
  });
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

export function behind(self: GameHost) {
  return forward(self.camYaw, -DODGE_SHOT.far).add(self.heroPos).setY(0);
}

export function stepDodged(self: GameHost, dt: number) {
  const d = self.dodged;
  if (!d) return;
  d.left -= dt;
  if (!heroAlive(self) || self.ended || self.guardT > 0) self.dodged = null;
  else if (d.shot && self.busy <= 0) dodgeShot(self, d);
  else if (d.left <= 0) self.dodged = null;
}

export function dodgeShot(self: GameHost, d: NonNullable<GameHost["dodged"]>) {
  const hero = self.hero!,
    { clip, dur, busy, there, loose, name, dmg, speed, size } = DODGE_SHOT,
    H = self.heroPos;
  self.dodged = self.bow = null;
  self.queued = false;
  self.tasks = self.tasks.filter((t) => t !== d.run); // she plants where the cartwheel has brought her
  takeAim(self);
  hero.stop();
  hero.skill(clip, dur);
  self.busy = self.attackLock = busy;
  self.swingId = ++self.ids;
  const on = () => hero.moveKey === clip; // another dodge cuts it short
  as(self, { owner: self.swingId, clock: startClock(self, clip, dur) }, () => {
    after(self, dur * loose, () => {
      if (!on()) return;
      looseArrow(self, { dmg, speed, size });
      self.fx.puff(H, 5, 1);
      sfx.dodge();
      const way = d.to.clone().sub(H).setY(0);
      let was = 0;
      run(self, dur * (there - loose), (k) => {
        const now = 1 - (1 - k) ** 2; // hardest at the release
        if (on()) H.addScaledVector(way, now - was);
        was = now;
      });
    });
    after(self, dur * there, () => {
      if (on()) self.fx.puff(H, 5, 1);
    });
  });
  if (!self.debugTools.looping)
    hud.set({
      banner: {
        id: ++self.ids,
        name,
        ribbon: "Shot",
        kind: "volley",
        tint: self.def.tint,
        awakening: false,
      },
    });
}
