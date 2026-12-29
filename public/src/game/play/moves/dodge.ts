import { AIR_SNIPE, DODGE_SHOT, SALTO } from "@/constants";
import { sfx } from "../../audio";
import { behind } from "../archer/dodge-shot";
import { endSniper } from "../combat/buffs";
import { interrupt } from "../combat/interrupt";
import { held } from "../combat/targets";
import { STEP_ASIDE } from "../constants";
import { followView } from "../core/camera";
import { airMoving, frozen, heroAlive, showering } from "../core/state";
import { as, run, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { forward } from "../../util";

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
  self.hero!.play("dodge", dur, false, heldNow ?? 0);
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
