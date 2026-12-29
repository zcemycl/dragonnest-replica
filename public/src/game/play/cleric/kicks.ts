import * as THREE from "three";
import { FAINT_KICK, KICK_SETS, KICKS } from "@/constants";
import { sfx } from "../../audio";
import { hud } from "../../store";
import { scheduleHits } from "../combat/hits";
import { pinpoint } from "../combat/strike";
import { reach } from "../combat/targets";
import { takeAim } from "../core/aim";
import { frozen, heroAlive } from "../core/state";
import { after, as, run, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { clamp, forward } from "../../util";

/** Kicks are of the ground: not in the air, nor on the way up into it (a jump's or salto's first moment). */
const grounded = (self: GameHost) =>
  self.heroPos.y <= 0.01 && self.vy <= 0 && !self.airCast;

const free = (self: GameHost) =>
  !frozen(self) &&
  heroAlive(self) &&
  !self.ended &&
  !self.rooted &&
  self.guardT <= 0 &&
  !self.sniper &&
  grounded(self);

const kicksOf = (self: GameHost) =>
  KICK_SETS.find((set) => self.hero?.hasClip(set[0].clip));

/** The Faint Kick's place among the skills: its row and its cooldown are kept there. */
const faintSlot = (self: GameHost) =>
  self.def.skills.findIndex((s) => s.steps[0].kind === "kick");

/** Whether a right click may throw the Faint Kick: on its row of the bar (Combat mode), and off cooldown. */
function faintReady(self: GameHost) {
  const slot = faintSlot(self);
  return (
    self.def.skills[slot]?.row === hud.get().page && !(self.cds[slot]! > 0)
  );
}

/** Whether the next right click is the Faint Kick: Rising Spin leaves that click to it. */
export const faintNext = (self: GameHost) =>
  self.kickT > 0 &&
  kicksOf(self)?.[self.kickNext]?.clip === FAINT_KICK.clip &&
  faintReady(self);

/** Right click: the hero's next kick, or, during a kick, once it ends. False: this hero has none. */
export function askKicks(self: GameHost) {
  const set = kicksOf(self);
  if (!set) return false;
  if (!free(self)) return true;
  if (self.busy > 0) self.kickAsk = KICKS.wait;
  else {
    const next = set[self.kickT > 0 ? self.kickNext : 0]!.clip,
      held = next === FAINT_KICK.clip && !faintReady(self);
    kick(self, held ? set[0].clip : next);
  }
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
  if (!grounded(self)) return; // the bar's button and debug come straight here
  const hero = self.hero!,
    set = KICK_SETS.find((s) => s.some((k) => k.clip === name))!,
    n = set.findIndex((k) => k.clip === name),
    { clip, dur, swing, travel } = set[n]!,
    { stop, window } = KICKS,
    t = self.def.tint,
    last = travel.length - 1;
  takeAim(self);
  if (clip === FAINT_KICK.clip) self.cds[faintSlot(self)] = FAINT_KICK.cd;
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
  const faint = clip === FAINT_KICK.clip;
  // the table is in the model's metres, and a foe ahead shortens the way; one the Faint Kick shoves off, less
  const size = hero.skin!.object.getWorldScale(new THREE.Vector3()).y,
    way = travel[last] * size,
    ahead = reach(self, way + stop),
    short =
      way && ahead < Infinity
        ? clamp((ahead + (faint ? FAINT_KICK.slide : 0) - stop) / way, 0, 1)
        : 1;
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
      if (faint) {
        const under = forward(self.yaw, 0.9).add(self.heroPos).setY(0);
        self.fx.puff(under, 6, 1.3); // a little dust: a strong kick
        return pinpoint(self, t, 0.6); // the heel's glint; where it lands is bigger
      }
      self.fx.slash(self.heroPos, self.yaw, t, {
        r: n ? 1.7 : 1.4, // a short streak off the foot, no more
        tilt: n ? -0.25 : 0.25,
        flip: true,
        dur: n ? 0.16 : 0.12,
      });
    });
  });
}
