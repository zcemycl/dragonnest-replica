import { HANDSPRING } from "@/constants";
import { sfx } from "../../audio";
import { endSniper } from "../combat/buffs";
import { interrupt } from "../combat/interrupt";
import { held } from "../combat/targets";
import { followView } from "../core/camera";
import { airMoving, heroAlive } from "../core/state";
import { as, run, shake, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { clamp, forward } from "../../util";

/**
 * Space with a direction: in or just after a dodge it waits for her to land; in a jump it goes at once. Up in an air move
 * it cuts in, direction or not. False: Space is not for this.
 */
export function askHandspring(self: GameHost) {
  if (
    self.def.weapon !== "bow" ||
    !self.hero?.hasClip(HANDSPRING.clip) ||
    !heroAlive(self)
  )
    return false;
  if (airMoving(self) && self.guardT <= 0) {
    interrupt(self);
    handspring(self); // no way held: ahead, where the view looks
    return true;
  }
  if (held(self) === null) return false;
  if (self.snipe && !self.debugTools.only) {
    self.snipe.spring = true;
    self.snipe.asked = false;
    return true;
  }
  const midAir =
    self.heroPos.y > 0.01 &&
    !self.airCast &&
    !self.rooted &&
    !self.sniper &&
    self.guardT <= 0 &&
    self.busy <= 0.1;
  if (midAir) handspring(self);
  return midAir;
}

export function handspring(self: GameHost, dodged = false) {
  const hero = self.hero!,
    { dur, frames, push, land, free, stood, high, air, tuck } = HANDSPRING,
    H = self.heroPos,
    keys = held(self) ?? 0,
    // as her cartwheel has two sides: going back or right, her right leads
    back = Math.sin(keys) < -0.01 || Math.cos(keys) < -0.99,
    clip = back ? HANDSPRING.clipRight : HANDSPRING.clip,
    travel = back ? HANDSPRING.travelRight : HANDSPRING.travel,
    from = H.y, // above the floor: called in a jump
    midAir = from > 0.01, // called in a jump: the run-up and the hand are left out
    start = midAir ? air : dodged ? tuck : 0,
    end = dodged ? stood : frames, // out of a dodge the standing up is left out too
    // forward is where the view looks, or the way of the keys held
    way = self.camYaw + keys,
    // the clip's frames are not whole steps of the table
    gone = (f: number) => {
      const i = Math.min(Math.floor(f), travel.length - 2);
      return travel[i]! + (travel[i + 1]! - travel[i]!) * clamp(f - i);
    };
  endSniper(self);
  self.stepTop = 0; // out of an Aerial Step she travels again
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  self.swingId = 0;
  self.dodgeCd = 0.75;
  followView(self);
  self.yaw = self.anchor = way;
  hero.stop();
  hero.skill(clip, dur, HANDSPRING.clip); // one setting for both sides
  if (start) hero.scrub(start / frames);
  self.busy = self.attackLock = ((free - start) / frames) * dur;
  self.rooted = self.airCast = true; // the way and the height are the clip's
  self.vy = 0;
  self.rise = null;
  sfx.dodge();
  self.fx.puff(H, 4, 1);
  const on = () => hero.moveKey === HANDSPRING.clip,
    arc = (f: number) => {
      const e = clamp((f - push) / (land - push));
      return 4 * high * e * (1 - e);
    },
    // out of a jump she joins the flight part way: what her height is off the arc goes by the landing
    off = midAir ? from - arc(start) : 0;
  let at: number = start,
    pushed = midAir,
    landed = false;
  // as out of a Rising Spin, an air skill can cut in while she is up (soaring); it then goes where the view looks
  const id = ++self.ids;
  self.castId = self.soarId = self.springId = id;
  self.onInterrupt = [() => (self.yaw = self.anchor = self.camYaw)];
  const move = (f: number) => {
    if (f > at) {
      H.addScaledVector(forward(way, 1), gone(f) - gone(at));
      at = f;
    }
    H.y = Math.max(
      0,
      arc(at) + off * (1 - clamp((at - start) / (land - start))),
    );
    if (!pushed && at >= push) {
      pushed = true;
      sfx.swing(true);
      shake(self, 0.1);
      self.fx.puff(H, 8, 1.4);
    }
    if (!landed && at >= land) {
      landed = true;
      shake(self, 0.28); // she comes down
      sfx.swing(true);
      self.fx.ring(H, 2.4, self.def.tint, 0.35);
      self.fx.puff(H, 12, 1.8);
    }
    if (at >= free) self.airCast = false;
    // rooted until she stands, so it does not turn with the view
    if (at >= end) self.rooted = false;
  };
  as(self, { owner: id, clock: startClock(self, HANDSPRING.clip, dur) }, () =>
    run(
      self,
      ((end - start) / frames) * dur - 0.02,
      // with the clip gone it counts as over
      () => move(on() ? hero.currentAt * frames : frames),
      () => {
        move(end);
        H.y = 0;
        self.rooted = self.airCast = false;
        if (self.castId === id) self.castId = 0;
        if (on()) hero.stop();
        self.yaw = self.anchor = self.camYaw;
      },
    ),
  );
}
