import { Foe } from "../foe";
import { hud } from "../store";
import {
  DODGE_SHOT,
  SALTO,
  WHIRL_DASH,
  RISING_SPIN,
  AIR_SNIPE,
} from "@/constants";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { STEP_ASIDE, SHEATHE_TIME, DRAW_TIME } from "./defs-2";
import { airSnipe } from "./fn-18";
import { as, heroAlive, startClock } from "./fn-3";
import { behind } from "./fn-11";
import { cast, frozen } from "./fn-19";
import { airMoving, endSniper, interrupt, showering } from "./fn-8";
import { followView } from "./fn-27";
import { held } from "./fn-6";
import { run } from "./fn-5";
import { handspring } from "./handspring";

export function toggleSheathe(self: GameHost) {
  const hero = self.hero;
  if (
    !hero ||
    !hero.hasClip("IdleSheathe") ||
    !heroAlive(self) ||
    self.ended ||
    self.busy > 0 ||
    self.rooted ||
    !!self.sniper ||
    self.guardT > 0 ||
    hero.playing ||
    self.heroPos.y > 0 ||
    held(self) !== null
  )
    return;
  const away = !self.sheathed,
    dur = away ? SHEATHE_TIME : DRAW_TIME;
  self.sheathed = hero.sheathed = away;
  const key = away ? "IdleSheathe" : "IdleDraw";
  hero.skill(key, dur);
  startClock(self, key, dur);
  self.busy = dur;
}

export function dodge(self: GameHost) {
  const leap = self.leap;
  if (leap && !frozen(self)) {
    // the second press waits for the cartwheel to land
    const heldNow = held(self);
    leap.next = heldNow === null ? leap.way : self.camYaw + heldNow;
    return;
  }
  const cut = airMoving(self); // out of an air move, while still up
  if (
    frozen(self) ||
    self.dodgeCd > 0 ||
    !heroAlive(self) ||
    self.ended ||
    (self.rooted && !showering(self) && !cut) ||
    self.cut > 0 ||
    self.guardT > 0
  )
    return;
  if (showering(self) || cut) interrupt(self);
  if (cut) self.rise = null; // a jump's clock, when the skill was called in one: gravity has her again
  self.dodgeCd = 0.75;
  endSniper(self);
  self.bow = null;
  self.swingId = 0;
  const { dur, busy, len } = self.def.dodge ?? STEP_ASIDE;
  self.busy = busy;
  self.attackLock = 0;
  const heldNow = held(self);
  followView(self);
  if (heldNow !== null) self.yaw = self.camYaw;
  self.hero!.stop(); // out of a parry or a jump too
  self.hero!.play(
    self.hero!.hasClip("Dodge") ? "dodge" : "roll",
    dur,
    false,
    heldNow ?? 0,
  ); // the model's own dodge when it has one
  sfx.dodge();
  self.fx.puff(self.heroPos, 4, 1);
  if (!self.hero!.moveKey) self.safe = Math.max(self.safe, dur + 0.06); // no clip to set i-frames on
  const yaw = self.yaw + (heldNow ?? 0),
    to = behind(self);
  const clock = startClock(self, self.hero!.moveKey ?? "", dur);
  as(self, { owner: 0, clock }, () =>
    run(self, dur - 0.02, (k, dt) => {
      // fast off the mark, slower at the end; the 0.7 is what that leaves of the distance
      const v = len / 0.7 / (dur - 0.02);
      self.heroPos.add(forward(yaw, v * (1 - k * 0.6) * dt));
    }),
  );
  self.dodged =
    self.def.weapon === "bow" && self.hero!.hasClip(DODGE_SHOT.clip)
      ? {
          to,
          run: self.tasks[self.tasks.length - 1],
          left: dur + DODGE_SHOT.late,
          shot: false,
        }
      : null;
  self.snipe = self.hero!.hasClip(AIR_SNIPE.clip)
    ? { left: dur + AIR_SNIPE.late, asked: false, way: yaw }
    : null;
  self.leap = self.hero!.hasClip(SALTO.clip)
    ? {
        way: yaw,
        run: self.tasks[self.tasks.length - 1],
        left: dur + SALTO.late,
        next: null,
      }
    : null;
}

export function soaring(self: GameHost) {
  return (
    self.castId !== 0 &&
    self.castId === self.soarId &&
    self.heroPos.y > RISING_SPIN.follow
  );
}

export function spinTarget(self: GameHost) {
  const H = self.heroPos;
  let best: Foe | null = null,
    near: number = RISING_SPIN.near;
  for (const f of self.foes) {
    if (!f.alive) continue;
    const gap = Math.hypot(f.pos.x - H.x, f.pos.z - H.z) - f.radius,
      open =
        f.state === "stagger" ||
        (f.state === "air" &&
          Math.hypot(f.vel.x, f.vel.z) < RISING_SPIN.thrown);
    if (open && gap <= near) {
      best = f;
      near = gap;
    }
  }
  return best;
}

export function askSpin(self: GameHost) {
  const slot = self.def.skills.findIndex((k) => k.anim === RISING_SPIN.clip),
    skill = self.def.skills[slot];
  if (!skill || skill.row !== hud.get().page || self.cds[slot] > 0)
    return false;
  if (self.rooted || !spinTarget(self)) return false;
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  cast(self, slot);
  return true;
}

export function askSnipe(self: GameHost) {
  // up in a handspring or an air move, the page picks as after a dodge: the Whirl Dash on its own page (nothing while it
  // cools), else the Air Snipe. While the Snipe is still aiming, the click is its own
  if (
    !self.snipeAim &&
    !frozen(self) &&
    (airMoving(self) || (self.castId === self.springId && soaring(self)))
  ) {
    const dash = dashSlot(self);
    if (dash >= 0) cast(self, dash);
    else if (
      self.castId !== self.snipeId &&
      self.hero!.hasClip(AIR_SNIPE.clip)
    ) {
      interrupt(self);
      self.rise = null;
      airSnipe(self);
    }
    return true;
  }
  if (!self.snipe || self.debugTools.only) return false;
  self.snipe.asked = true;
  self.snipe.spring = false;
  return true;
}

/** The Whirl Dash's place on the bar when the page shown has it, else -1. */
function dashSlot(self: GameHost) {
  const slot = self.def.skills.findIndex((k) => k.anim === WHIRL_DASH.clip);
  return self.def.skills[slot]?.row === hud.get().page ? slot : -1;
}

export function stepSnipe(self: GameHost, dt: number) {
  const s = self.snipe;
  if (!s) return;
  s.left -= dt;
  if (!heroAlive(self) || self.ended || self.guardT > 0 || self.rooted)
    self.snipe = null;
  else if (
    (s.asked || s.spring) &&
    // on the floor once the dodge lets her go; an air dodge gives way to the snipe at once
    ((self.busy <= 0 && self.heroPos.y <= 0.01) ||
      (!s.spring && self.heroPos.y > 0.01 && !self.airCast)) &&
    self.leap?.next == null // a salto asked for goes first
  )
    if (s.spring) handspring(self, true);
    else afterDodge(self);
  else if (!s.asked && !s.spring && s.left <= 0) self.snipe = null;
}

export function afterDodge(self: GameHost) {
  const slot = dashSlot(self);
  if (slot < 0) return airSnipe(self);
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  cast(self, slot);
}
