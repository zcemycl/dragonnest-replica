import type { Step, Tint } from "../types";
import { FLIP_KICK } from "@/constants";
import { beam } from "../shapes";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { area, reaches } from "./fn-7";
import { inside } from "./fn-6";
import { run } from "./fn-5";
import { shake } from "./fn-3";
import { looseArrow } from "./fn-14";

export function flipKick(self: GameHost, s: Step, t: Tint) {
  const F = FLIP_KICK,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    yaw = self.yaw,
    from = H.y, // above the floor: called in a jump
    whole = F.path[F.path.length - 1]!.t - 0.05,
    runs = F.path[1].t;
  let time = 0,
    went = 0,
    ghosts = 0,
    hit = false,
    loosed = 0,
    down = 0;
  self.airCast = true;
  self.vy = 0;
  sfx.dodge();
  fx.puff(H, 6, 1.2);
  // where she is on the path at this second: the clip's frame, and the metres gone
  const along = (now: number) => {
    const i = Math.max(
        1,
        F.path.findIndex((p) => p.t >= now),
      ),
      a = F.path[i - 1]!,
      b = F.path[i]!,
      k = clamp((now - a.t) / (b.t - a.t));
    return { f: a.f + (b.f - a.f) * k, at: a.at + (b.at - a.at) * k };
  };
  // a foe right in front holds her there: she rams it instead of running through it
  const blocked = () => {
    const low = H.clone().setY(0.9), // the foe's height, jumping or not
      shape = beam(low, forward(yaw, 0.9).add(low), 0.3);
    return self.foes.some((f) => f.alive && reaches(self, shape, f));
  };
  // the ram takes the small ones along, back to her lunge, where the arrows find them
  const grip = { power: 2 } as const;
  const ram = () => {
    const at = forward(yaw, F.ahead).add(H).setY(0);
    fx.ring(at, F.r * 1.3, t, 0.35);
    fx.puff(at, 14, 2);
    sfx.boom(1);
    shake(self, 0.45);
    self.post.kick(0.2);
    area(self, at, F.r, s.dmg, {
      push: 0,
      tint: t,
      power: 3,
      grip: { hit: grip, secs: whole },
      heavy: true,
      from: H.clone().setY(0),
    });
  };
  run(
    self,
    whole,
    (_k, dt) => {
      time += dt;
      const { f, at } = along(time),
        step = at - went;
      went = at;
      if (step < 0 || !blocked()) H.addScaledVector(forward(yaw, 1), step);
      inside(self, H);
      // called in a jump, what height she had goes off over the charge; the handspring's is in the clip
      H.y = from * Math.max(0, 1 - time / runs);
      hero.scrub(Math.min(f, F.frames - 0.01) / F.frames);
      while (time < runs && time >= ghosts * F.ghost) {
        ghosts++;
        fx.ghost(hero.root, t, 0.35);
      }
      if (!hit && f >= F.hit) {
        hit = true;
        ram();
      }
      if (down < F.touches.length && f >= F.touches[down]!) {
        down++;
        sfx.swing(true);
        fx.puff(H, 8, 1.4);
        shake(self, 0.15);
      }
      while (loosed < F.arrows && f >= F.first + loosed * F.every) {
        loosed++;
        const last = loosed === F.arrows;
        if (last) self.carried.release(grip);
        looseArrow(self, {
          dmg: F.dmg,
          pierce: true, // through all she holds
          thrown: last
            ? { effect: "float", launch: F.lift, push: 0, lift: true }
            : undefined,
        });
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
