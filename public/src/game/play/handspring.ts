import { HANDSPRING } from "@/constants";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { as, heroAlive, startClock } from "./fn-3";
import { run } from "./fn-5";
import { held } from "./fn-6";
import { endSniper } from "./fn-8";
import { followView } from "./fn-27";

/** Space: in or just after a dodge it waits for her to land; in a jump it goes at once. False: Space is only a jump. */
export function askHandspring(self: GameHost) {
  if (
    self.def.weapon !== "bow" ||
    !self.hero?.hasClip(HANDSPRING.clip) ||
    !heroAlive(self)
  )
    return false;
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

export function handspring(self: GameHost) {
  const hero = self.hero!,
    { clip, dur, frames, hand, push, land, free, high, air, travel } =
      HANDSPRING,
    H = self.heroPos,
    from = H.y, // above the floor: called in a jump
    start = from > 0.01 ? air : 0,
    // forward is where the view looks, or the way of the keys held
    way = self.camYaw + (held(self) ?? 0),
    // the clip's frames are not whole steps of the table
    gone = (f: number) => {
      const i = Math.min(Math.floor(f), travel.length - 2);
      return travel[i]! + (travel[i + 1]! - travel[i]!) * clamp(f - i);
    };
  endSniper(self);
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  self.swingId = 0;
  self.dodgeCd = 0.75;
  followView(self);
  self.yaw = self.anchor = way;
  hero.stop();
  hero.skill(clip, dur);
  if (start) hero.scrub(start / frames);
  self.busy = self.attackLock = ((free - start) / frames) * dur;
  self.rooted = self.airCast = true; // the way and the height are the clip's
  self.vy = 0;
  self.rise = null;
  sfx.dodge();
  self.fx.puff(H, 4, 1);
  let at: number = start,
    pushed = false,
    landed = false;
  const move = (f: number) => {
    if (f > at) {
      H.addScaledVector(forward(way, 1), gone(f) - gone(at));
      at = f;
    }
    const down = clamp((at - start) / (hand - start)),
      e = clamp((at - push) / (land - push));
    H.y = from * (1 - down * down) + 4 * high * e * (1 - e);
    if (!pushed && at >= push) {
      pushed = true;
      sfx.swing(true);
      self.fx.puff(H, 6, 1.2);
    }
    if (!landed && at >= land) {
      landed = true;
      self.fx.puff(H, 5, 1.1);
    }
    if (at >= free) self.rooted = self.airCast = false;
  };
  as(self, { owner: 0, clock: startClock(self, clip, dur) }, () =>
    run(
      self,
      ((frames - start) / frames) * dur - 0.02,
      // with the clip gone it counts as over
      () => move(hero.moveKey === clip ? hero.currentAt * frames : frames),
      () => {
        move(frames);
        H.y = 0;
      },
    ),
  );
}
