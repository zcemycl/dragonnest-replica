import * as THREE from "three";
import type { Step, Tint } from "../../types";
import { sfx } from "../../audio";
import { dampAngle, forward } from "../../util";
import type { GameHost } from "../host";
import { EMBER, RUSH_TURN } from "../constants";
import { heroAlive } from "../core/state";
import { after, shake } from "../core/timing";
import { takeAim } from "../core/aim";
import { chest, focusOn, run } from "../core/timing";
import { inside, spot } from "../combat/targets";

/** A shield rush: a run you can see, plain, with no trail or sparks, that ends in a spinning shield shove. Every effect waits for the smash. */
export function charge(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    len = s.len ?? 8,
    go = s.dur ?? 0.7;
  let g = 0,
    step = 1;
  sfx.swing(true);
  sfx.zap(go + 0.4); // crackling until the shield swings round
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
      // it steers after the crosshair while it runs (the view turns freely, as in a channel)
      const was = self.yaw;
      takeAim(self);
      self.yaw = dampAngle(was, self.yaw, RUSH_TURN, dt);
      self.anchor = self.yaw;
      H.add(forward(self.yaw, (len / go) * dt));
      inside(self, H);
      g += dt;
      if (g > 0.17) {
        g -= 0.17;
        step = -step; // a footfall: alternate feet, dust and rock kicked up
        const p = forward(self.yaw + Math.PI / 2, 0.18 * step).add(H);
        fx.puff(p, 5, 1, 0xc8b898, 2.4, 0.55);
        fx.spikes(p, 0.55, 4, t, true);
      }
    },
    () => focusOn(self, chest(self)),
  );
}

export function leap(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    r = s.r ?? 2,
    yaw = self.yaw,
    len = spot(self, (s.len ?? 6) + 3).distanceTo(H);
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
      H.y = Math.sin(Math.min(1, k) * Math.PI) * 3.2; // peak: 2 body heights
      if (k > 0.5) fx.dashDust(chest(self).setY(H.y), yaw, t);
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
      sfx.thunder();
      focusOn(self, chest(self));
      self.post.kick(0.24, 0.12, t[1]);
      shake(self, 0.7);
    },
  );
}

/**
 * Shield guard: the shield comes up before his face and he leans in behind it for dur seconds, walking with WASD;
 * every hit lands on the shield for no damage (hurtHero). Nothing else can be done until it drops.
 */
export function guard(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!;
  self.guardT = s.dur ?? 5;
  hero.guard = true;
  hero.stop();
  const face = hero.shieldFace(new THREE.Vector3()) ?? chest(self);
  fx.flash(face, t, 0.8);
  fx.ring(H, 1.6, t, 0.5);
  sfx.hit();
  shake(self, 0.06);
}
