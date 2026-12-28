import * as THREE from "three";
import type { Step, Tint } from "../types";
import { sfx } from "../audio";
import { dampAngle, forward, rand } from "../util";
import type { GameHost } from "./host";
import { CHANNEL_HOLD, CHANNEL_END } from "./defs-1";
import { heroAlive, maxHp, shake } from "./fn-3";
import { chest, run, takeAim } from "./fn-5";
import { raiseWard } from "./fn-8";

export function stepHoly1(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    dur = s.dur ?? 1;
  switch (s.kind) {
    case "ward": {
      // Ward: the same torch raise as Beacon; a shield sign lights over his head and the next n hits that land on him
      // are parried for no damage, until they are used up or dur seconds pass.
      const tip = new THREE.Vector3(),
        top = (hero.weaponTip(tip) ?? chest(self).setY(H.y + 2.6)).clone();
      fx.flash(top, t, 0.7);
      fx.light(top, t[1], 10, 0.8);
      fx.ring(H, 2.2, t, 0.6);
      fx.motes(H, t, 14, 1.4, 2.5);
      sfx.boom(0.4);
      shake(self, 0.08);
      run(self, 0.65, () => fx.torch(hero.weaponTip(tip) ?? top, t, 0.22));
      raiseWard(self, n, s.dur ?? 30);
      break;
    }
    case "beacon": {
      // Beacon: the mace is raised overhead like a torch; it catches fire with holy light, heals him and bursts out,
      // burning every foe around him, while the flame burns on at the head until he lowers it.
      const tip = new THREE.Vector3(),
        at = () => hero.weaponTip(tip) ?? chest(self).setY(H.y + 2.6),
        top = at().clone();
      const heal = Math.min(maxHp(self) - self.hp, s.heal ?? 0);
      if (heal > 0) {
        self.hp += heal;
        self.pops.push({
          p: chest(self).setY(H.y + 2.2),
          t: 0,
          text: `+${Math.round(heal)}`,
          crit: false,
          hostile: false,
          dx: 0,
        });
      }
      // soft light only: a small glow at the head, a faint ring, motes, and red crosses floating over his head
      fx.flash(top, t, 0.7);
      fx.light(top, t[1], 10, 0.8);
      fx.ring(H, r, t, 0.7);
      fx.motes(H, t, 18, r * 0.7, 2.5);
      fx.redCrosses(() => chest(self).setY(H.y + 2.05), 7, 1.2);
      sfx.boom(0.4);
      shake(self, 0.08);
      run(self, 0.65, () => fx.torch(at(), t, 0.26));
      break;
    }
    case "channel": {
      // Bolt Drive: he raised the mace out ahead during the lead-in (clip 0-7 of 27); now a great electric beam pours
      // from its head down the line for as long as the key is held (min to dur s), then he lowers it (clip 19-27).
      const clipA = 7 / 27,
        clipB = 19 / 27,
        key = self.holdKey,
        len = s.len ?? 20,
        tip = new THREE.Vector3();
      const at = () => {
        const p =
          hero.weaponTip(tip) ?? chest(self).add(forward(self.yaw, 0.9));
        return { p: p.clone(), yaw: self.yaw };
      };
      const end = fx.beam(at, r, len, t, dur + 0.2);
      const hush = sfx.zap(dur);
      self.onInterrupt.push(() => {
        over = true;
        end();
        hush();
      });
      hero.scrub(clipA);
      fx.flash(at().p, t, 1);
      let lit = 0,
        held = 0,
        over = false;
      const go = self.go;
      if (go)
        go.each = (o) => {
          shake(self, 0.05);
          if (Math.random() < 0.35) fx.bolt(o.pos.clone(), 4, t, 0.4);
        };
      const finish = () => {
        if (over) return;
        over = true;
        if (go) go.over = true;
        end();
        hush();
        const from = clipB;
        let u = 0;
        run(
          self,
          CHANNEL_END,
          (_k, dt) => {
            u += dt / CHANNEL_END;
            hero.scrub(from + (1 - from) * Math.min(1, u));
          },
          () => {
            hero.scrub(1);
            self.castId = 0;
            self.rooted = false;
            self.busy = 0;
            self.attackLock = 0;
          },
        );
      };
      run(
        self,
        dur,
        (_k, dt) => {
          if (over) return;
          held += dt;
          if (
            !heroAlive(self) ||
            (held > (key ? (s.min ?? 0.4) : CHANNEL_HOLD) &&
              !self.keys.has(key))
          ) {
            finish();
            return;
          }
          hero.scrub(
            clipA + (clipB - clipA) * (0.5 - 0.5 * Math.cos(held * 5)),
          ); // the mace thrusts in and out a little
          const was = self.yaw;
          takeAim(self);
          self.yaw = dampAngle(was, self.yaw, 6, dt);
          self.anchor = self.yaw;
          const a = at(),
            f = forward(self.yaw);
          shake(self, 0.025);
          if ((lit -= dt) <= 0) {
            lit = 0.3;
            fx.light(a.p, t[1], 6, 0.45);
          } // the light lasts only while he holds fx.flash(a.p, t, 0.45 + Math.random() * 0.2);
          if (Math.random() < dt * 14) {
            const d = rand(1, len * 0.8);
            fx.sparks(
              a.p.clone().add(f.clone().multiplyScalar(d)),
              t,
              3,
              5,
              0.6,
            );
          }
        },
        finish,
      );
      break;
    }
  }
}
