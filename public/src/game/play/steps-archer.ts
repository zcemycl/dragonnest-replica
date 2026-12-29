import type { Step, Tint } from "../types";
import { CLIP_FPS, SNIPER, AIR_RAIN, ARROW_SHOWER } from "@/constants";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { airRainHeight } from "./defs-1";
import { run } from "./fn-5";
import { eagleDive, risingSpin } from "./fn-13";
import { flipKick } from "./flip-kick";
import { rainArrow, showerArrow } from "./fn-14";
import { whirlDash } from "./fn-12";

export function stepArcher(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1;
  switch (s.kind) {
    case "sniper": {
      // Sniper Stand: planted in a diagonal lunge; the clicks shoot her n arrows, each through every foe in its way (stepBow, moveShots).
      self.sniper = { left: n, dmg: s.dmg };
      self.endured = 0;
      self.cds[self.def.skills.findIndex((k) => k.steps.includes(s))] = 0; // it starts when she stands up
      self.dodged = null;
      self.queued = false;
      hero.stance = SNIPER.clip;
      fx.puff(H, 3, 0.6);
      fx.ring(H, 2.6, SNIPER.tint as Tint, 0.7);
      fx.motes(H, SNIPER.tint as Tint, 30, 1, 3);
      break;
    }
    case "rain": {
      // Air Rain: up she goes, her body with her, an arrow every few frames of the clip at the ground ahead, and down again.
      const { frames, first, end, dur: whole } = AIR_RAIN,
        every = (end - first) / n;
      const from = H.y, // above the floor: called in a jump
        skip = from > 0.01 ? AIR_RAIN.off / CLIP_FPS : 0;
      let loosed = 0;
      self.airCast = true;
      self.airId = self.castId;
      self.vy = 0;
      sfx.swing(true);
      fx.puff(H, 8, 1.5);
      fx.ring(H, 2, t);
      run(
        self,
        whole - 0.05 - skip,
        () => {
          const f = hero.currentAt * frames; // the clip's own frame, so height and pose never part
          H.y = airRainHeight(f, from);
          while (loosed < n && f >= first + loosed * every)
            rainArrow(self, loosed++, s.dmg);
        },
        () => {
          H.y = 0;
          self.vy = 0;
          self.airCast = false;
          fx.puff(H, 6, 1.2);
        },
      );
      break;
    }
    case "shower": {
      // Arrow Shower: planted, bent back, an arrow to the sky every few frames of the clip; a ring marks where they fall.
      const { frames, first, every, range, spread, dur: whole } = ARROW_SHOWER,
        at = forward(self.yaw, range).add(H);
      let loosed = 0;
      self.showerId = self.castId;
      self.endured = 0;
      fx.ring(at, spread, t, 1.2);
      run(self, whole - 0.05, () => {
        const f = hero.currentAt * frames;
        while (loosed < n && f >= first + loosed * every) {
          if (loosed % 20 === 0) fx.ring(at, spread, t, 1.2);
          showerArrow(self, loosed++, s.dmg);
        }
      });
      break;
    }
    case "drill": {
      self.airId = self.castId;
      whirlDash(self, s, t);
      break;
    }
    case "dive": {
      self.airId = self.castId;
      eagleDive(self, s, t);
      break;
    }
    case "soar": {
      risingSpin(self, s, t);
      break;
    }
    case "flipkick": {
      self.airId = self.castId;
      flipKick(self, s, t);
      break;
    }
  }
}
