import type { Step, Tint } from "../../types";
import { AIR_RAIN, ARCHER_MOVES, ARROW_SHOWER, SNIPER } from "@/constants";
import { sfx } from "../../audio";
import { cueHit } from "../../hits";
import { forward } from "../../util";
import type { GameHost } from "../host";
import { airRainHeight } from "./heights";
import { touchDown, takeOff } from "../core/air";
import { run } from "../core/timing";
import { eagleDive } from "./eagle-dive";
import { flipKick } from "./flip-kick";
import { rainArrow, showerArrow } from "./arrows";
import { whirlDash } from "./whirl-dash";

/** Sniper Stand: planted in a diagonal lunge; the clicks shoot her n arrows, each through every foe in its way (stepBow, moveShots). */
export function sniper(self: GameHost, s: Step) {
  const { fx, heroPos: H } = self,
    tint = SNIPER.tint as Tint;
  self.sniper = { left: s.n ?? 1 };
  self.endured = 0;
  self.cds[self.def.skills.findIndex((k) => k.steps.includes(s))] = 0; // it starts when she stands up
  self.dodged = null;
  self.queued = false;
  self.hero!.stance = SNIPER.clip;
  fx.puff(H, 3, 0.6);
  fx.ring(H, 2.6, tint, 0.7);
  fx.motes(H, tint, 30, 1, 3);
}

/** Air Rain: up she goes, her body with her, an arrow every few frames of the clip at the ground ahead, and down again. */
export function rain(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    { frames, first, end, dur } = AIR_RAIN,
    every = (end - first) / n,
    from = H.y, // above the floor: called in a jump
    skip = from > 0.01 ? (AIR_RAIN.off / frames) * dur : 0;
  let loosed = 0;
  takeOff(self);
  self.airId = self.castId;
  sfx.swing(true);
  fx.puff(H, 8, 1.5);
  fx.ring(H, 2, t);
  run(
    self,
    dur - 0.05 - skip,
    () => {
      const f = hero.currentAt * frames; // the clip's own frame, so height and pose never part
      H.y = airRainHeight(f, from);
      while (loosed < n && f >= first + loosed * every)
        rainArrow(self, loosed++, cueHit(ARCHER_MOVES.rain, "arrow"));
    },
    () => {
      touchDown(self);
      fx.puff(H, 6, 1.2);
    },
  );
}

/** Arrow Shower: planted, bent back, an arrow to the sky every few frames of the clip; a ring marks where they fall. */
export function shower(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    { frames, first, every, range, spread, dur } = ARROW_SHOWER,
    at = forward(self.yaw, range).add(H);
  let loosed = 0;
  self.showerId = self.castId;
  self.endured = 0;
  fx.ring(at, spread, t, 1.2);
  run(self, dur - 0.05, () => {
    const f = hero.currentAt * frames;
    while (loosed < n && f >= first + loosed * every) {
      if (loosed % 20 === 0) fx.ring(at, spread, t, 1.2);
      showerArrow(self, loosed++, cueHit(ARCHER_MOVES.shower, "arrow"));
    }
  });
}

export function drill(self: GameHost, s: Step, t: Tint) {
  self.airId = self.castId;
  whirlDash(self, s, t);
}

export function dive(self: GameHost, s: Step, t: Tint) {
  self.airId = self.castId;
  eagleDive(self, s, t);
}

export function flipkick(self: GameHost, s: Step, t: Tint) {
  self.airId = self.castId;
  flipKick(self, s, t);
}
