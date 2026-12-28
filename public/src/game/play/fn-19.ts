import { barRows } from "../classes";
import { hud } from "../store";
import { SALTO, RISING_SPIN, AIR_SNIPE } from "@/constants";
import { skillMove } from "../rhythm";
import { sfx } from "../audio";
import { clamp, forward, wrapAngle } from "../util";
import { BAR, BAR_KEYS } from "@/constants";
import type { GameHost } from "./host";
import { Task } from "./defs-1";
import { TOUCH_STEP, DOUBLE_TAP } from "./defs-2";
import { as, heroAlive, startClock } from "./fn-3";
import { castNow } from "./fn-20";
import { askHandspring } from "./handspring";
import { askAerialStep } from "./aerial-step";
import { dodge, spinTarget } from "./fn-17";
import { endSniper } from "./fn-8";
import {
  faceView,
  followView,
  nextPace,
  nextView,
  orbitBy,
  toggleFreeze,
} from "./fn-27";
import { may } from "./fn-16";
import { orbiting } from "./fn-1";
import { press } from "./fn-10";
import { run, tiltView } from "./fn-5";
import { turnView } from "./fn-6";

export function salto(self: GameHost, cartwheel: Task, way: number) {
  const hero = self.hero!,
    { clip, dur, busy, len, height, off, down } = SALTO,
    H = self.heroPos;
  const spring = self.snipe?.spring; // Space, pressed before the salto began
  self.leap = self.dodged = self.bow = null;
  self.snipe = null;
  self.queued = false;
  self.swingId = 0;
  self.tasks = self.tasks.filter((t) => t !== cartwheel);
  self.dodgeCd = 0.75;
  self.busy = busy;
  self.attackLock = 0;
  followView(self);
  self.yaw = self.camYaw;
  hero.stop();
  hero.play("salto", dur, false, wrapAngle(way - self.yaw));
  self.snipe = hero.hasClip(AIR_SNIPE.clip)
    ? { left: dur + AIR_SNIPE.late, asked: false, way, spring }
    : null;
  sfx.dodge();
  self.fx.puff(H, 6, 1.2);
  self.airCast = true; // the height is the salto's own, not gravity's
  self.vy = 0;
  as(
    self,
    { owner: 0, clock: startClock(self, hero.moveKey ?? clip, dur) },
    () =>
      run(
        self,
        dur - 0.02,
        (k, dt) => {
          H.addScaledVector(forward(way, 1), (len / (dur - 0.02)) * dt);
          H.y = height * Math.sin(Math.PI * clamp((k - off) / (down - off)));
        },
        () => {
          H.y = 0;
          self.airCast = false;
          self.fx.puff(H, 4, 1);
        },
      ),
  );
}

export function tapWalk(self: GameHost, code: string, at: number) {
  const twice = self.tap?.code === code && at - self.tap.at <= DOUBLE_TAP;
  self.tap = twice ? null : { code, at };
  if (twice && may(self, "Dodge")) dodge(self);
}

export function jump(self: GameHost) {
  if (askAerialStep(self)) return;
  if (!frozen(self) && askHandspring(self)) return;
  if (
    frozen(self) ||
    self.heroPos.y > 0.01 ||
    self.rooted ||
    !!self.sniper ||
    self.guardT > 0 ||
    !heroAlive(self) ||
    self.busy > 0.1
  )
    return;
  self.vy = 8.6;
  self.airClick = 0;
  self.fx.puff(self.heroPos, 3, 0.7);
  if (!self.hero!.hasClip("Jump")) return;
  const len = (2 * 8.6) / 24; // the clip spans the time in the air: it lands as he does
  self.hero!.skill("Jump", len);
  self.rise = startClock(self, "Jump", len);
}

export function playing(_self: GameHost) {
  return hud.get().phase === "play" && !hud.get().paused;
}

export function frozen(self: GameHost) {
  return self.practice && self.pace === 0;
}

export function setStick(self: GameHost, x: number | null, z = 0) {
  self.stick = x === null || Math.hypot(x, z) < 0.25 ? null : { x, z };
}

export function touchLook(self: GameHost, dx: number, dy: number, now: number) {
  if (!playing(self)) return;
  if (orbiting(self)) {
    orbitBy(self, dx, dy);
    if (!self.practice) faceView(self);
    return;
  }
  turnView(self, -dx * hud.get().mouse * TOUCH_STEP);
  tiltView(self, dx, dy * 1.4, now);
}

export function setAttack(self: GameHost, on: boolean) {
  if (on && !playing(self)) return;
  self.mouse = on;
  if (on) press(self);
}

export function touchDodge(self: GameHost) {
  if (playing(self) && may(self, "Dodge")) dodge(self);
}

export function touchJump(self: GameHost) {
  if (playing(self) && may(self, "Jump")) jump(self);
}

export function holdSkill(self: GameHost, i: number, on: boolean) {
  const key = BAR_KEYS[i % BAR];
  if (!on) {
    self.keys.delete(key);
    return;
  }
  if (!playing(self) || frozen(self)) return;
  self.keys.add(key);
  cast(self, i);
}

export function touchView(self: GameHost) {
  if (self.practice) nextView(self);
}

export function touchPace(self: GameHost) {
  if (self.practice) nextPace(self);
}

export function touchFreeze(self: GameHost) {
  if (self.practice) toggleFreeze(self);
}

export function flipPage(self: GameHost) {
  const rows = barRows(self.def, BAR);
  if (rows.length < 2) return;
  hud.set({ page: (hud.get().page + 1) % rows.length });
  if (hud.get().phase !== "play") return;
  sfx.cast();
  self.fx.ring(self.heroPos, 1.6, self.def.tint, 0.3);
}

export function cast(self: GameHost, slot: number | "ult") {
  const s = slot === "ult" ? self.def.awakening : self.def.skills[slot];
  if (!s || !may(self, skillMove(s))) return;
  if (s.anim === RISING_SPIN.clip && !spinTarget(self)) return;
  if (self.sniper) {
    if (self.busy <= 0) endSniper(self); // the key again: she stands up
  } else {
    const at = barRows(self.def, BAR)
      .map((row) => row.indexOf(slot as number))
      .find((k) => k >= 0);
    castNow(self, slot, at === undefined ? "" : BAR_KEYS[at]);
  }
}
