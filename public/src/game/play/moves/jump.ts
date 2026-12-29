import { AIR_SNIPE, GRAVITY, SALTO } from "@/constants";
import { sfx } from "../../audio";
import { askAerialStep } from "../archer/aerial-step";
import { askHandspring } from "../archer/handspring";
import { DOUBLE_TAP } from "../constants";
import { followView } from "../core/camera";
import { frozen, heroAlive } from "../core/state";
import { as, run, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { may } from "./debug";
import { dodge } from "./dodge";
import type { Task } from "../types";
import { clamp, forward, wrapAngle } from "../../util";

export function stepLeap(self: GameHost, dt: number) {
  const l = self.leap;
  if (!l) return;
  l.left -= dt;
  if (
    !heroAlive(self) ||
    self.ended ||
    self.guardT > 0 ||
    self.rooted ||
    !!self.sniper ||
    self.airCast ||
    self.heroPos.y > 0.01
  )
    self.leap = null;
  else if (l.next !== null && self.busy <= 0) salto(self, l.run, l.next);
  else if (l.next === null && l.left <= 0) self.leap = null;
}

export function salto(self: GameHost, cartwheel: Task | null, way: number) {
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
  const len = (2 * 8.6) / GRAVITY; // the clip spans the time in the air: it lands as he does
  self.hero!.skill("Jump", len);
  self.rise = startClock(self, "Jump", len);
}
