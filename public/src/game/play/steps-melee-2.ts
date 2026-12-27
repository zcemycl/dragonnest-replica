import * as THREE from "three";
import type { Step, Tint } from "../types";
import { Foe } from "../foe";
import { pillar } from "../shapes";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { EMBER } from "./defs-2";
import { after, shake } from "./fn-3";
import { reaches, shown } from "./fn-7";
import { chest, focusOn, run } from "./fn-5";
import { inside, spot, strikeFoe } from "./fn-6";

export function stepMelee2(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    launch = s.launch ?? 0,
    yaw = self.yaw;
  switch (s.kind) {
    case "leap": {
      const len = spot(self, (s.len ?? 6) + 3).distanceTo(H);
      hero.play("leap", 0.8);
      sfx.swing(true);
      fx.puff(H, 8, 1.5);
      fx.ring(H, 2.4, t);
      self.airCast = true;
      run(
        self,
        0.6,
        (k, dt) => {
          H.add(forward(yaw, (len / 0.6) * dt));
          inside(self, H);
          H.y = Math.sin(Math.min(1, k * 1.0) * Math.PI) * 3.2;
          /* peak 2 body heights (1.6 each) */ if (k > 0.5) {
            fx.dashDust(chest(self).setY(H.y), yaw, t);
          }
          const tip = hero.weaponTip(self.tip);
          if (tip) {
            fx.torch(tip, EMBER);
            if (Math.floor(k * 60) % 6 === 0)
              fx.light(tip.clone().setY(tip.y - 1.4), EMBER[1], 30, 0.12);
          }
        },
        () => {
          H.y = 0;
          self.vy = 0;
          self.airCast = false;
          fx.boom(H, r * 0.62, t);
          fx.decal("crack", H, r, t[1], 3);
          fx.spikes(H, r, 14, t, true);
          fx.debris(H, 16, 11);
          fx.dome(H, r, t, 0.4);
          sfx.boom(1.3);
          focusOn(self, chest(self));
          self.post.kick(0.24, 0.12, t[1]);
          shake(self, 0.7);
        },
      );
      break;
    }
    case "waves":
      for (let i = 0; i < n; i++)
        after(self, i * 0.17, () => {
          hero.play(i % 2 ? "swingB" : "swingA", 0.3);
          sfx.swing(true);
          const a = yaw + (n > 2 ? ((i % 3) - 1) * 0.2 : 0),
            f = forward(a),
            p = f.clone().multiplyScalar(1).add(H),
            hit = new Set<Foe>(),
            tilt = i % 2 ? 0.75 : -0.75;
          let g = 1;
          fx.slash(H, yaw, t, { r: 3, tilt, flip: i % 2 === 1 });
          run(self, 0.55, (_k, dt) => {
            p.addScaledVector(f, ((s.len ?? 16) / 0.55) * dt);
            g += dt;
            if (g > 0.045) {
              g = 0;
              fx.slash(p, a, t, {
                r: r * 1.25,
                tilt,
                dur: 0.3,
                flip: i % 2 === 1,
              });
              fx.motes(p, t, 2, r * 0.7, 1.5);
              fx.puff(p, 1, 1.1);
            }
            const blow = shown(self, pillar(p, r), 0.3);
            for (const o of self.foes)
              if (o.alive && !hit.has(o) && reaches(self, blow, o)) {
                hit.add(o);
                strikeFoe(self, o, s.dmg, H, launch || 5, 4, t);
                sfx.hit();
                shake(self, 0.08);
              }
          });
        });
      break;
    case "guard": {
      // Shield guard: the shield comes up before his face and he leans in behind it for dur seconds, walking with WASD;
      // every hit lands on the shield for no damage (hurtHero). Nothing else can be done until it drops.
      self.guardT = s.dur ?? 5;
      hero.guard = true;
      hero.stop();
      const face = hero.shieldFace(new THREE.Vector3()) ?? chest(self);
      fx.flash(face, t, 0.8);
      fx.ring(H, 1.6, t, 0.5);
      sfx.hit();
      shake(self, 0.06);
      break;
    }
  }
}
