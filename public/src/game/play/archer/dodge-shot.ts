import { ARCHER_MOVES, DODGE_SHOT } from "@/constants";
import { sfx } from "../../audio";
import { cueHit } from "../../hits";
import { looseArrow } from "./arrows";
import { takeAim } from "../core/aim";
import { heroAlive } from "../core/state";
import { after, as, run, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { forward } from "../../util";

export function behind(self: GameHost) {
  return forward(self.camYaw, -DODGE_SHOT.far).add(self.heroPos).setY(0);
}

export function stepDodged(self: GameHost, dt: number) {
  const d = self.dodged;
  if (!d) return;
  d.left -= dt;
  if (!heroAlive(self) || self.ended || self.guardT > 0) self.dodged = null;
  else if (d.shot && self.busy <= 0) dodgeShot(self, d);
  else if (d.left <= 0) self.dodged = null;
}

export function dodgeShot(self: GameHost, d: NonNullable<GameHost["dodged"]>) {
  const hero = self.hero!,
    { clip, dur, busy, there, loose, speed, size } = DODGE_SHOT,
    H = self.heroPos;
  self.dodged = self.bow = null;
  self.queued = false;
  self.tasks = self.tasks.filter((t) => t !== d.run); // she plants where the cartwheel has brought her
  takeAim(self);
  hero.stop();
  hero.skill(clip, dur);
  self.busy = self.attackLock = busy;
  self.swingId = ++self.ids;
  const on = () => hero.moveKey === clip; // another dodge cuts it short
  as(self, { owner: self.swingId, clock: startClock(self, clip, dur) }, () => {
    after(self, dur * loose, () => {
      if (!on()) return;
      looseArrow(self, cueHit(ARCHER_MOVES.dodgeShot, "arrow"), {
        speed,
        size,
      });
      self.fx.puff(H, 5, 1);
      sfx.dodge();
      const way = d.to.clone().sub(H).setY(0);
      let was = 0;
      run(self, dur * (there - loose), (k) => {
        const now = 1 - (1 - k) ** 2; // hardest at the release
        if (on()) H.addScaledVector(way, now - was);
        was = now;
      });
    });
    after(self, dur * there, () => {
      if (on()) self.fx.puff(H, 5, 1);
    });
  });
}
