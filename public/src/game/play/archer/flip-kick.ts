import { ARCHER_MOVES, FLIP_KICK } from "@/constants";
import type { Hit } from "@/types";
import { sfx } from "../../audio";
import { cueHit } from "../../hits";
import { looseArrow } from "./arrows";
import { reaches } from "../combat/area";
import { strikeHit } from "../combat/cue";
import { letGo } from "../combat/hits";
import { impact } from "../combat/impact";
import { inside } from "../combat/targets";
import { takeOff, touchDown } from "../core/air";
import { run, shake } from "../core/timing";
import type { GameHost } from "../host";
import { beam, lay, middle } from "../../shapes";
import type { Step, Tint } from "../../types";
import { clamp, forward } from "../../util";

export function flipKick(self: GameHost, _s: Step, t: Tint) {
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
  takeOff(self);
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
  let rammed: Hit | null = null;
  const release = () => {
    if (rammed) letGo(self, rammed, grip);
  };
  const ram = () => {
    const hit = cueHit(ARCHER_MOVES.flip, "ram"),
      under = H.clone().setY(0),
      zone = lay(hit.shape, under, yaw),
      at = middle(zone).setY(0),
      r = zone.kind === "round" ? zone.r : 2;
    impact(self, at, t, {
      r,
      ring: 1.3,
      crack: false,
      puff: 14,
      spread: 2,
      jolt: 0.45,
      kick: 0.2,
    });
    rammed = hit;
    const carry = { hit: grip, secs: whole };
    strikeHit(self, hit, under, { tint: t, grip: carry }, zone);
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
        if (last) release();
        const arrow = cueHit(ARCHER_MOVES.flip, last ? "last" : "arrow");
        looseArrow(self, arrow, { pierce: true }); // through all she holds
      }
    },
    () => {
      release();
      touchDown(self);
      hero.scrub(1);
    },
  );
}
