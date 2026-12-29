import { AIR_RAIN, BAR, BAR_KEYS, RISING_SPIN } from "@/constants";
import { barRows } from "../../classes";
import { spinTarget } from "../archer/rising-spin";
import { endSniper } from "../combat/buffs";
import { interrupt } from "../combat/interrupt";
import { CHANNEL_END, CHANNEL_HOLD } from "../constants";
import { takeAim } from "../core/aim";
import { takeOff } from "../core/air";
import { airMoving, frozen, heroAlive, soaring } from "../core/state";
import { after, as, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { castSteps } from "./cast-steps";
import { fitsHeight } from "./connects";
import { may } from "./debug";
import { STEPS } from "./skills";
import { aerialInPlay } from "../../aerial";
import { skillKey, skillMove } from "../../rhythm";
import { hud } from "../../store";
import type { Skill } from "../../types";

export function cast(self: GameHost, slot: number) {
  const s = self.def.skills[slot];
  if (!s || !may(self, skillMove(s))) return;
  if (s.anim === RISING_SPIN.clip && !spinTarget(self)) return;
  if (self.sniper) {
    if (self.busy <= 0) endSniper(self); // the key again: she stands up
  } else {
    const at = barRows(self.def, BAR)
      .map((row) => row.indexOf(slot))
      .find((k) => k >= 0);
    castNow(self, slot, at === undefined ? "" : BAR_KEYS[at]);
  }
}

export function castNow(self: GameHost, slot: number, holdKey: string) {
  if (
    hud.get().phase !== "play" ||
    hud.get().paused ||
    frozen(self) ||
    !heroAlive(self) ||
    self.ended ||
    (self.rooted && !airMoving(self) && !soaring(self)) ||
    self.guardT > 0
  )
    return;
  const skill: Skill | undefined = self.def.skills[slot];
  if (!skill || self.cds[slot] > 0 || !fitsHeight(self, skill)) return;
  const [first] = skill.steps;
  if (STEPS[first.kind].alone)
    return STEPS[first.kind].run(self, first, skill.tint);
  const key = skill.anim ? skillKey(skill.anim, skill.name) : "",
    aerial = aerialInPlay(key);
  if (airMoving(self) || soaring(self)) {
    interrupt(self); // one air attack into the next
    self.rise = null; // a jump's clock, when the move was called in one
  }
  takeAim(self);
  // Air Rain called in a jump: she is off the floor already, so its crouch and spring-off are left out
  const skip =
    skill.anim === AIR_RAIN.clip && self.heroPos.y > 0.01
      ? (AIR_RAIN.off / AIR_RAIN.frames) * AIR_RAIN.dur
      : 0;
  if (skip) {
    self.hero!.stop(); // the jump's clip gives way
    self.bow = null;
    self.queued = false;
  }
  const lead = 0.05,
    lock =
      Math.max(...skill.steps.map((s) => (s.at ?? 0) + STEPS[s.kind].lock(s))) -
      skip;
  self.busy = lead + lock;
  self.rooted = true;
  if (!skillMove(skill)) self.safe = Math.max(self.safe, lead + lock + 0.25); // no clip to set i-frames on
  self.swingId = 0;
  self.attackLock = self.busy;
  const channel = skill.steps.find((s) => s.kind === "channel");
  // a channel paces its own clip, so its clock reads the clip's place
  const clock = channel
    ? startClock(
        self,
        key,
        lead + (channel.at ?? 0) + CHANNEL_HOLD + CHANNEL_END,
        () => (self.hero!.moveKey === key ? self.hero!.currentAt : null),
      )
    : startClock(self, key, lead + lock + skip);
  const id = ++self.ids;
  self.castId = id;
  self.onInterrupt = [];
  if (aerial) self.airId = id;
  as(self, { owner: id, clock }, () => {
    if (aerial && self.heroPos.y > 0.01) hang(self, lead + lock);
    castSteps(self, slot, skill, {
      id,
      key,
      lead,
      lock,
      skip,
      holdKey,
      channel,
    });
  });
}

/** An air attack called up in the air: gravity leaves her there until it is done. */
function hang(self: GameHost, secs: number) {
  takeOff(self);
  self.rise = null;
  after(self, secs, () => (self.airCast = false));
}
