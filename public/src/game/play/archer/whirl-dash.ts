import * as THREE from "three";
import { ARCHER_MOVES, GRAVITY, WHIRL_DASH } from "@/constants";
import { sfx } from "../../audio";
import { cueHit } from "../../hits";
import { reaches } from "../combat/area";
import { strikeHit } from "../combat/cue";
import { impact } from "../combat/impact";
import { interrupt } from "../combat/interrupt";
import { inside } from "../combat/targets";
import { takeOff } from "../core/air";
import { run } from "../core/timing";
import type { GameHost } from "../host";
import { lay, middle } from "../../shapes";
import type { Step, Tint } from "../../types";
import { clamp, forward } from "../../util";

export function whirlDash(self: GameHost, _s: Step, t: Tint) {
  const { frames, crouch, dive, loop, plant, spring, drill, land } = WHIRL_DASH,
    { reach, drawn, pitch, hips, ride, rate } = WHIRL_DASH,
    { fx, heroPos: H } = self,
    hero = self.hero!,
    yaw = self.yaw,
    // called in the air it is the whirl alone: no lunge, and gravity takes her from its end
    aloft = H.y > 0.01,
    fall = Math.tan(THREE.MathUtils.degToRad(pitch)), // metres down for each metre on
    first = aloft ? crouch : 0, // up there she is not standing to begin with
    end = spring + drill + land - 0.05,
    // k of the way into the drill: turned from the angle the clip is drawn at to her own, and down to skim the floor
    tilt = (k: number) =>
      hero.lean(-(drawn - pitch) * k, hips, Math.max(0, hips - ride - H.y) * k),
    pose = (f: number) => hero.scrub(Math.min(f, frames - 0.01) / frames);
  let time = 0,
    next = 0,
    done = 0,
    landed = -1,
    stamped = false,
    falling = false;
  if (aloft) takeOff(self);
  sfx.swing(true);
  fx.puff(H, 8, 1.5);
  fx.ring(H, 2, t);
  // the drill's hits hold the small ones to her until the stamp sends them up
  const grip = { power: 2 } as const,
    drillHit = () => cueHit(ARCHER_MOVES.whirl, "drill");
  const stamp = () => {
    stamped = true;
    self.carried.release(grip);
    const hit = cueHit(ARCHER_MOVES.whirl, "stamp"),
      under = H.clone().setY(0),
      zone = lay(hit.shape, under, yaw),
      at = middle(zone).setY(0),
      r = zone.kind === "round" ? zone.r : 2;
    impact(self, at, t, { r, crack: true, puff: 10, jolt: 0.4, kick: 0.2 });
    strikeHit(self, hit, under, { tint: t }, zone);
  };
  // the whirl's end in the air: the move is over, and she is free to act as she falls from a jump
  const letGo = () => {
    falling = true;
    interrupt(self);
    if (H.y <= 0.01) return;
    const secs = Math.sqrt((2 * H.y) / GRAVITY);
    hero.skill("Jump", 2 * secs);
    hero.scrub(0.5); // the clip's second half is the way down
  };
  // the wind-up, the drill, and on the floor the lunge from wherever it stopped
  const move = (dt: number) => {
    if (time < spring) {
      const f = first + (dive - first) * (time / spring);
      tilt(clamp((f - crouch) / (dive - crouch)));
      return pose(f);
    }
    if (landed < 0) {
      const part = Math.min(1 - done, dt / drill);
      done += part;
      H.addScaledVector(forward(yaw, 1), part * reach); // the same reach from a jump
      if (aloft) H.y = Math.max(0, H.y - part * reach * fall);
      inside(self, H);
      tilt(1);
      pose(dive + (((time - spring) * rate) % 1) * (loop - dive));
      const shape = lay(drillHit().shape, H, yaw);
      const stopped = self.foes.some(
        (f) => f.alive && f.mass === Infinity && reaches(self, shape, f),
      );
      if (done < 1 && !stopped) return;
      landed = time;
      if (aloft) return letGo();
    }
    const x = Math.min(1, (time - landed) / Math.max(0.01, end - landed)),
      into = Math.min(1, x / 0.15); // into the diagonal lunge, its own angle again
    tilt(1 - into);
    if (!stamped && into === 1) stamp();
    pose(
      into < 1
        ? loop + (plant - loop) * into
        : plant + (frames - plant) * ((x - 0.15) / 0.85),
    );
  };
  run(
    self,
    end,
    (_k, dt) => {
      time += dt;
      if (!falling) move(dt);
      if (falling) return;
      const drilling = drillHit();
      while (time >= next * drilling.tick!.every) {
        next++;
        strikeHit(self, drilling, H.clone(), {
          yaw,
          tint: t,
          grip: stamped ? undefined : { hit: grip, secs: 1 },
        });
        if (landed >= 0) continue;
        fx.ghost(hero.root, t, 0.3);
        fx.motes(H.clone().setY(H.y + (aloft ? hips : ride)), t, 4, 0.6, 2);
        sfx.swing();
      }
    },
    () => {
      if (falling) return; // the jump's fall has her
      self.carried.release(grip);
      tilt(0);
      hero.scrub(1);
    },
  );
}
