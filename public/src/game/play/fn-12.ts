import * as THREE from "three";
import type { Step, Tint } from "../types";
import { WHIRL_DASH } from "@/constants";
import { beam } from "../shapes";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { area, reaches, strike } from "./fn-7";
import { inside } from "./fn-6";
import { run } from "./fn-5";
import { shake } from "./fn-3";

export function whirlDash(self: GameHost, s: Step, t: Tint) {
  const {
      frames,
      dive,
      loop,
      plant,
      spring,
      drill,
      land,
      up,
      angle,
      rate,
      every,
      tick,
      r,
      ahead,
      burst,
    } = WHIRL_DASH,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    yaw = self.yaw,
    from = H.y, // above the floor: called in a jump
    top = Math.max(up, from),
    slope = Math.tan(THREE.MathUtils.degToRad(angle)),
    pose = (f: number) => hero.scrub(Math.min(f, frames - 0.01) / frames);
  let time = 0,
    next = 0,
    landed = -1,
    height = 0;
  self.airCast = true;
  self.vy = 0;
  sfx.swing(true);
  fx.puff(H, 8, 1.5);
  fx.ring(H, 2, t);
  // her body and legs: from the hips to past the feet
  const body = () =>
    beam(
      H.clone().setY(H.y + 0.9),
      forward(yaw, 1.2)
        .add(H)
        .setY(H.y + 0.65),
      r,
    );
  // the drill's hits hold the small ones to her until the stamp sends them up
  const grip = { power: 2 } as const;
  let stamped = false;
  const stamp = () => {
    stamped = true;
    self.carried.release(grip);
    const at = forward(yaw, ahead).add(H).setY(0);
    fx.decal("crack", at, burst, t[1], 0.9);
    fx.ring(at, burst * 1.2, t, 0.35);
    fx.puff(at, 10, 1.8);
    sfx.boom(1);
    shake(self, 0.4);
    self.post.kick(0.2);
    area(self, at, burst, s.dmg, {
      tint: t,
      throw: { effect: "float", launch: WHIRL_DASH.lift, push: 0, lift: true },
      power: 3,
      heavy: true,
      from: H.clone().setY(0),
    });
  };
  // the lift, the drill, and the lunge down from wherever it stopped
  const move = (dt: number) => {
    if (time < spring) {
      const x = time / spring;
      H.y = from + (top - from) * (1 - (1 - x) ** 2);
      pose(dive * x);
      return;
    }
    if (landed < 0) {
      const fall = Math.min(H.y, (top / drill) * dt);
      H.y -= fall;
      H.addScaledVector(forward(yaw, 1), (fall / top) * (up / slope)); // the same reach from a jump, only steeper
      inside(self, H);
      pose(dive + (((time - spring) * rate) % 1) * (loop - dive));
      const shape = body();
      const stopped = self.foes.some(
        (f) => f.alive && f.mass === Infinity && reaches(self, shape, f),
      );
      if (H.y > 0 && !stopped) return;
      landed = time;
      height = H.y;
    }
    // down, stamp, hold, stand
    const since = time - landed,
      was = H.y;
    H.y = height * Math.max(0, 1 - since / 0.12);
    if (was > 0 && H.y === 0) stamp();
    else if (height === 0 && since === 0) stamp();
    const x = Math.min(1, since / (spring + drill + land - 0.05 - landed));
    pose(
      x < 0.15
        ? loop + (plant - loop) * (x / 0.15)
        : plant + (frames - plant) * ((x - 0.15) / 0.85),
    );
  };
  run(
    self,
    spring + drill + land - 0.05,
    (_k, dt) => {
      time += dt;
      move(dt);
      while (time >= next * every) {
        next++;
        strike(self, body(), tick, {
          push: 0,
          tint: t,
          from: H.clone(),
          grip: stamped ? undefined : { hit: grip, secs: 1 },
        });
        if (landed >= 0) continue;
        fx.ghost(hero.root, t, 0.3);
        fx.motes(H.clone().setY(H.y + 0.9), t, 4, 0.6, 2);
        sfx.swing();
      }
    },
    () => {
      self.carried.release(grip);
      H.y = 0;
      self.vy = 0;
      self.airCast = false;
      hero.scrub(1);
    },
  );
}
