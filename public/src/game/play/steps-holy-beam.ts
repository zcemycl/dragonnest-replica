import type { Step, Tint } from "../types";
import { beam } from "../shapes";
import { sfx } from "../audio";
import { dampAngle, forward } from "../util";
import type { GameHost } from "./host";
import { shake } from "./fn-3";
import { reaches, shown } from "./fn-7";
import { chest, run, takeAim } from "./fn-5";
import { strikeFoe } from "./fn-6";

export function stepHolyBeam(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    r = s.r ?? 2,
    dur = s.dur ?? 1;
  switch (s.kind) {
    case "beam": {
      let g = 0;
      hero.play("channel", dur + 0.1, false);
      sfx.beam(dur);
      const at = () => ({
        p: chest(self).add(forward(self.yaw, 0.9)),
        yaw: self.yaw,
      });
      fx.beam(at, r, s.len ?? 24, t, dur);
      fx.light(H, t[1], 14, dur);
      run(self, dur, (k, dt) => {
        const was = self.yaw;
        takeAim(self);
        self.yaw = dampAngle(was, self.yaw, 8, dt);
        self.anchor = self.yaw;
        fx.flash(at().p, t, 1.5);
        g += dt;
        shake(self, 0.02);
        if (g < 0.1) return;
        g = 0;
        const from = at().p,
          ray = shown(
            self,
            beam(
              from,
              from.clone().addScaledVector(forward(self.yaw), s.len ?? 24),
              r + 0.3,
            ),
            0.12,
          );
        let any = false;
        for (const o of self.foes) {
          if (o.alive && reaches(self, ray, o)) {
            strikeFoe(self, o, s.dmg, H, k > 0.85 ? 8 : 1.5, 2.5, t);
            any = true;
          }
        }
        if (any) {
          sfx.hit();
          shake(self, 0.06);
        }
      });
      break;
    }
  }
}
