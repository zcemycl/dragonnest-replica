import * as THREE from "three";
import { KICK_SETS, KICKS } from "@/constants";
import { sfx } from "../../audio";
import { scheduleHits } from "../combat/hits";
import { reach } from "../combat/targets";
import { takeAim } from "../core/aim";
import { frozen, heroAlive } from "../core/state";
import { after, as, run, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { clamp, forward } from "../../util";

const free = (self: GameHost) =>
  !frozen(self) &&
  heroAlive(self) &&
  !self.ended &&
  !self.rooted &&
  self.guardT <= 0 &&
  !self.sniper &&
  self.heroPos.y <= 0.01;

const kicksOf = (self: GameHost) =>
  KICK_SETS.find((set) => self.hero?.hasClip(set[0].clip));

/** Right click: the hero's next wheel kick, or, during a kick, once it ends. False: this hero has none. */
export function askKicks(self: GameHost) {
  const set = kicksOf(self);
  if (!set) return false;
  if (!free(self)) return true;
  if (self.busy > 0) self.kickAsk = KICKS.wait;
  else kick(self, set[self.kickT > 0 ? self.kickNext : 0]!.clip);
  return true;
}

/** Each frame: the next leg is forgotten after a while, and a click that was waiting goes. */
export function stepKicks(self: GameHost, dt: number, move: number) {
  self.kickT -= move;
  if (self.kickAsk <= 0) return;
  self.kickAsk -= dt;
  if (self.busy > 0 || !free(self)) return;
  self.kickAsk = 0;
  askKicks(self);
}

export function kick(self: GameHost, name: string) {
  const hero = self.hero!,
    set = KICK_SETS.find((s) => s.some((k) => k.clip === name))!,
    n = set.findIndex((k) => k.clip === name),
    { clip, dur, swing, travel } = set[n]!,
    { stop, window } = KICKS,
    t = self.def.tint,
    last = travel.length - 1;
  takeAim(self);
  hero.stop(); // out of the last kick's, a parry's or a jump's tail
  hero.skill(clip, dur);
  self.kickNext = (n + 1) % set.length;
  self.kickT = dur + window;
  self.kickAsk = 0;
  self.queued = false;
  self.bow = self.dodged = null; // the bow drops its draw
  self.chainT = 0; // the mace chain starts over
  self.landing = null;
  self.busy = self.attackLock = dur;
  self.swingId = ++self.ids;
  // the table is in the model's metres, and a foe ahead shortens the way
  const size = hero.skin!.object.getWorldScale(new THREE.Vector3()).y,
    way = travel[last] * size,
    ahead = reach(self, way + stop),
    short = way && ahead < Infinity ? clamp((ahead - stop) / way, 0, 1) : 1;
  const at = (k: number) => {
    const f = k * last,
      i = Math.min(last - 1, Math.floor(f));
    return (travel[i] + (travel[i + 1] - travel[i]) * (f - i)) * size * short;
  };
  as(self, { owner: self.swingId, clock: startClock(self, clip, dur) }, () => {
    scheduleHits(self, clip, dur);
    let was = 0;
    run(self, dur, (k) => {
      self.heroPos.add(forward(self.yaw, at(k) - was));
      was = at(k);
    });
    after(self, (swing / last) * dur, () => {
      sfx.swing(n > 0);
      self.fx.slash(self.heroPos, self.yaw, t, {
        r: n ? 1.7 : 1.4, // a short streak off the foot, no more
        tilt: n ? -0.25 : 0.25,
        flip: true,
        dur: n ? 0.16 : 0.12,
      });
    });
  });
}
