import type { Step, Tint } from "../types";
import { Foe } from "../foe";
import { front, pillar } from "../shapes";
import { sfx } from "../audio";
import { dampAngle, forward, rand } from "../util";
import type { GameHost } from "./host";
import { RUSH_TURN } from "./defs-2";
import { after, heroAlive, shake } from "./fn-3";
import { area, reaches, shown, strike } from "./fn-7";
import { chest, focusOn, hitstop, run, takeAim } from "./fn-5";
import { inside, strikeFoe } from "./fn-6";

export function stepMelee1(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    launch = s.launch ?? 0,
    yaw = self.yaw;
  switch (s.kind) {
    case "spin":
      hero.play("spin", n * 0.13 + 0.1);
      for (let i = 0; i < n; i++)
        after(self, i * 0.13, () => {
          fx.slash(H, self.yaw + i * 2.2, t, {
            r,
            whirl: true,
            tilt: rand(-0.25, 0.25),
            dur: 0.34,
            y: rand(0.6, 1.2),
          });
          if (i % 2 === 0) fx.ring(H, r * 1.1, t, 0.4);
          fx.puff(H, 3, 1.3, 0xc8b898, 5);
          sfx.swing(true);
          area(self, H, r, s.dmg, {
            launch,
            push: i === n - 1 ? 7 : 1,
            tint: t,
            heavy: i === n - 1,
          });
        });
      break;
    case "blow": {
      // Shield Blow: step through and drive the shield into whatever is in front; heavy knockback.
      hero.play("blow", 0.62);
      sfx.swing(true);
      after(self, 0.1, () =>
        run(self, 0.14, (_k, dt) => {
          H.add(forward(yaw, (1.3 / 0.14) * dt));
          inside(self, H);
        }),
      );
      after(self, 0.25, () => {
        const ahead = forward(yaw, 1.1).add(H);
        fx.flash(ahead.clone().setY(1.1), t, 1.8);
        fx.ring(ahead, r * 0.8, t, 0.35);
        fx.slash(H, yaw, t, { r, tilt: 0.05, dur: 0.3 });
        fx.puff(ahead, 6, 1.4);
        focusOn(self, chest(self));
        shake(self, 0.3);
        strike(self, front(H, yaw, 2 * r * Math.sin(0.9), r), s.dmg, {
          launch,
          push: 9,
          tint: t,
          heavy: true,
          from: H.clone(),
        });
      });
      break;
    }
    case "charge": {
      // dur, when given, is a run you can see (a shield rush) that ends in a spinning shield shove; otherwise a 0.26 s burst
      // A shield rush (dur given) runs plain, with no trail or sparks: every effect waits for the smash.
      const len = s.len ?? 10,
        from = H.clone(),
        seen = new Set<Foe>(),
        go = s.dur ?? 0.26,
        rush = !!s.dur;
      let g = 0,
        step = 1;
      hero.play("dash", 0.36);
      sfx.swing(true);
      if (rush) sfx.zap(go + 0.4); // crackling until the shield swings round
      if (!rush) {
        self.post.lines = 1;
        fx.trail(from, yaw, len, 2.4, t, 1);
        fx.ghost(hero.root, t);
      }
      if (s.dur)
        after(self, go + 0.2, () => {
          if (!heroAlive(self)) return;
          const p = forward(self.yaw, 1.2).add(H); // the shield comes round to where the rush ended up facing
          fx.burst(p, 2.6, t);
          fx.ring(H, 3.4, t);
          fx.puff(H, 10, 1.8);
          sfx.hit();
          shake(self, 0.35);
          self.post.kick(0.2);
        });
      run(
        self,
        go,
        (_k, dt) => {
          // a shield rush steers after the crosshair while it runs (the view turns freely, as in a channel); a burst goes straight
          if (rush) {
            const was = self.yaw;
            takeAim(self);
            self.yaw = dampAngle(was, self.yaw, RUSH_TURN, dt);
            self.anchor = self.yaw;
          }
          const by = forward(rush ? self.yaw : yaw, (len / go) * dt);
          H.add(by);
          inside(self, H);
          if (rush) {
            g += dt;
            if (g > 0.17) {
              g -= 0.17;
              step = -step; // a footfall: alternate feet, dust and rock kicked up
              const p = forward(self.yaw + Math.PI / 2, 0.18 * step).add(H);
              fx.puff(p, 5, 1, 0xc8b898, 2.4, 0.55);
              fx.spikes(p, 0.55, 4, t, true);
            }
            return;
          }
          fx.dashDust(H, yaw, t);
          g += dt;
          if (g > 0.05) {
            g = 0;
            fx.ghost(hero.root, t, 0.5);
          }
          const cut = shown(self, pillar(H, 2.3));
          for (const f of self.foes)
            if (f.alive && !seen.has(f) && reaches(self, cut, f)) {
              seen.add(f);
              strikeFoe(self, f, s.dmg, H, launch, 4, t);
              fx.slash(f.pos, yaw + rand(-1, 1), t, {
                r: 2.2,
                tilt: rand(-1.4, 1.4),
                dur: 0.28,
              });
              sfx.hit();
              shake(self, 0.12);
              hitstop(self, 0.02);
            }
        },
        () => {
          focusOn(self, chest(self));
          if (rush) return;
          fx.slash(H, yaw, t, { r: 3.6, tilt: -0.3, dur: 0.4 });
          fx.ring(H, 3, t);
          fx.puff(H, 8, 1.6);
          self.post.kick(0.18);
        },
      );
      break;
    }
  }
}
