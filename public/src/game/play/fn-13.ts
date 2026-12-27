import * as THREE from "three";
import type { Step, Tint } from "../types";
import { EAGLE_DIVE, RISING_SPIN } from "@/constants";
import { beam } from "../shapes";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { area, strike } from "./fn-7";
import { inside } from "./fn-6";
import { run } from "./fn-5";
import { shake } from "./fn-3";
import { spinTarget } from "./fn-17";

export function eagleDive(self: GameHost, s: Step, t: Tint) {
  const E = EAGLE_DIVE,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    yaw = self.yaw,
    from = H.y, // above the floor: called in a jump
    top = Math.max(E.up, from + 0.6),
    falls = E.spin + E.drop,
    leaves = falls + E.plant,
    lands = leaves + E.flip,
    whole = lands + E.stand - 0.05;
  let time = 0,
    next = 0,
    went = 0,
    stamped = false;
  self.airCast = true;
  self.vy = 0;
  sfx.swing(true);
  fx.puff(H, 8, 1.5);
  fx.ring(H, 2, t);
  const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
  const stamp = () => {
    fx.decal("crack", H, E.burst, t[1], 0.9);
    fx.ring(H, E.burst * 1.2, t, 0.35);
    fx.puff(H, 12, 1.8);
    sfx.boom(1.2);
    shake(self, 0.5);
    self.post.kick(0.25);
    area(self, H, E.burst, s.dmg, {
      launch: 6,
      push: 6,
      tint: t,
      heavy: true,
    });
  };
  run(
    self,
    whole,
    (_k, dt) => {
      time += dt;
      // how far along the ground she is by now, counted forward from where she began
      let gone: number, frame: number;
      if (time < E.spin) {
        const k = time / E.spin;
        H.y = mix(from, top, 1 - (1 - k) ** 2);
        gone = E.ahead * k;
        frame = mix(from > 0.01 ? E.off : 0, E.top, k); // off the floor already: no crouch
      } else if (time < falls) {
        const k = (time - E.spin) / E.drop;
        H.y = top * (1 - k * k);
        gone = E.ahead + E.dive * k;
        frame = mix(E.top, E.hit, k);
      } else if (time < leaves) {
        H.y = 0;
        gone = E.ahead + E.dive;
        frame = mix(E.hit, E.bounce, (time - falls) / E.plant);
      } else {
        const k = clamp((time - leaves) / E.flip);
        H.y = 4 * E.hop * k * (1 - k);
        gone = E.ahead + E.dive - E.back * k;
        frame =
          time < lands
            ? mix(E.bounce, E.down, k)
            : mix(E.down, E.frames, (time - lands) / E.stand);
      }
      H.addScaledVector(forward(yaw, 1), gone - went);
      went = gone;
      inside(self, H);
      hero.scrub(Math.min(frame, E.frames - 0.01) / E.frames);
      if (!stamped && time >= falls) {
        stamped = true;
        stamp();
      }
      while (time >= next * E.every) {
        next++;
        const low = H.clone().setY(H.y + 0.2);
        strike(self, beam(low, low.clone().setY(H.y + 1.7), E.r), E.tick, {
          push: 2,
          tint: t,
          from: H.clone(),
        });
        if (H.y > 0) {
          fx.ghost(hero.root, t, 0.3);
          sfx.swing();
        }
      }
    },
    () => {
      H.y = 0;
      self.vy = 0;
      self.airCast = false;
      hero.scrub(1);
    },
  );
}

export function risingSpin(self: GameHost, s: Step, t: Tint) {
  const R = RISING_SPIN,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    foe = spinTarget(self),
    from = H.y,
    spins = R.turns * R.turn,
    high = from + R.turns * R.step,
    whole = R.crouch + spins + R.fall + R.land - 0.05;
  if (foe) self.yaw = Math.atan2(foe.pos.x - H.x, foe.pos.z - H.z);
  let time = 0,
    spun = -R.crouch,
    turned = 0,
    next = 0;
  const id = self.castId;
  self.soarId = id;
  self.airCast = true;
  self.vy = 0;
  sfx.swing(true);
  fx.puff(H, 6, 1.2);
  ["J_Bip_L_Foot", "J_Bip_R_Foot"].forEach((bone, side) => {
    const foot = new THREE.Vector3();
    fx.ribbon(
      () =>
        self.castId === id && time > R.crouch && time < R.crouch + spins
          ? hero.nodeWorld(bone, foot)
          : null,
      t,
      R.crouch + spins,
      side * Math.PI,
    );
  });
  run(
    self,
    whole,
    (_k, dt) => {
      time += dt;
      spun = time - R.crouch;
      let frame: number;
      if (spun < 0) frame = R.off * (time / R.crouch);
      else if (spun < spins) {
        H.y = from + R.step * (spun / R.turn);
        frame = R.off + (R.top - R.off) * (spun / spins);
        if (spun >= turned * R.turn) {
          turned++;
          sfx.swing(true);
          fx.ring(H, 1.2, t, 0.3, 0);
        }
      } else {
        const down = spun - spins,
          k = clamp(down / R.fall);
        H.y = high * (1 - k * k);
        frame =
          down < R.fall
            ? R.top + (R.touch - R.top) * k
            : R.touch + (R.frames - R.touch) * ((down - R.fall) / R.land);
      }
      hero.scrub(Math.min(frame, R.frames - 0.01) / R.frames);
      while (time >= next * R.every) {
        next++;
        // a column from the floor up to her: the foe coming up below is still struck
        const low = H.clone().setY(0);
        strike(self, beam(low, H.clone().setY(H.y + 1.5), R.r), s.dmg, {
          from: low,
          tint: t,
          push: 0,
          throw: { effect: "float", launch: R.lift, push: 0, lift: true },
        });
      }
    },
    () => {
      H.y = 0;
      self.vy = 0;
      self.airCast = false;
      fx.puff(H, 6, 1.2);
      hero.scrub(1);
    },
  );
}
