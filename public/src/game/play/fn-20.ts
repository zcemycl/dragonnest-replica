import type { Skill } from "../types";
import { hud } from "../store";
import {
  CLIP_FPS,
  AIR_RAIN,
  WHIRL_DASH,
  EAGLE_DIVE,
  RISING_SPIN,
} from "@/constants";
import { skillKey, skillMove } from "../rhythm";
import type { GameHost } from "./host";
import { LOCK, CHANNEL_HOLD, CHANNEL_END } from "./defs-1";
import { CUT_IN } from "./defs-2";
import { as, heroAlive, startClock } from "./fn-3";
import { castSteps } from "./fn-21";
import { frozen } from "./fn-19";
import { airMoving, interrupt } from "./fn-8";
import { soaring } from "./fn-17";
import { takeAim } from "./fn-5";

export function castNow(self: GameHost, slot: number | "ult", holdKey: string) {
  if (
    hud.get().phase !== "play" ||
    hud.get().paused ||
    frozen(self) ||
    !heroAlive(self) ||
    self.ended ||
    (self.rooted && !airMoving(self) && !soaring(self)) ||
    self.cut > 0 ||
    self.guardT > 0
  )
    return;
  const ult = slot === "ult",
    skill: Skill | undefined = ult ? self.def.awakening : self.def.skills[slot];
  if (!skill || (ult ? self.gauge < 100 : self.cds[slot] > 0)) return;
  if (airMoving(self) || soaring(self)) {
    const air = [
      EAGLE_DIVE.clip,
      WHIRL_DASH.clip,
      AIR_RAIN.clip,
      RISING_SPIN.clip, // only with a foe to carry up (cast)
    ];
    if (!air.some((c) => c === skill.anim)) return; // only an air attack follows
    interrupt(self);
    self.rise = null; // a jump's clock, when the move was called in one
  }
  takeAim(self);
  // Air Rain called in a jump: she is off the floor already, so its crouch and spring-off are left out
  const skip =
    skill.anim === AIR_RAIN.clip && self.heroPos.y > 0.01
      ? AIR_RAIN.off / CLIP_FPS
      : 0;
  if (skip) {
    self.hero!.stop(); // the jump's clip gives way
    self.bow = null;
    self.queued = false;
  }
  const lead = ult ? CUT_IN : 0.05,
    lock =
      Math.max(...skill.steps.map((s) => (s.at ?? 0) + LOCK[s.kind](s))) - skip;
  self.busy = lead + lock;
  self.rooted = true;
  if (ult || !skillMove(skill))
    self.safe = Math.max(self.safe, lead + lock + 0.25); // no clip to set i-frames on
  self.swingId = 0;
  self.attackLock = self.busy;
  const channel = skill.steps.find((s) => s.kind === "channel");
  const key = skill.anim && !ult ? skillKey(skill.anim, skill.name) : "",
    // a channel paces its own clip, so its clock reads the clip's place
    clock = channel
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
  as(self, { owner: id, clock }, () =>
    castSteps(self, slot, skill, {
      id,
      key,
      lead,
      lock,
      skip,
      holdKey,
      channel,
    }),
  );
}
