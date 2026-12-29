import { ARCHER_MOVES, EAGLE_DIVE } from "@/constants";
import { sfx } from "../../audio";
import { cueHit } from "../../hits";
import { strikeHit } from "../combat/cue";
import { impact } from "../combat/impact";
import { inside } from "../combat/targets";
import { takeOff, touchDown } from "../core/air";
import { run } from "../core/timing";
import type { GameHost } from "../host";
import { lay } from "../../shapes";
import type { Step, Tint } from "../../types";
import { clamp, forward } from "../../util";

export function eagleDive(self: GameHost, _s: Step, t: Tint) {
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
  takeOff(self);
  sfx.swing(true);
  fx.puff(H, 8, 1.5);
  fx.ring(H, 2, t);
  const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
  const stamp = () => {
    const hit = cueHit(ARCHER_MOVES.eagle, "stamp"),
      zone = lay(hit.shape, H, yaw),
      r = zone.kind === "round" ? zone.r : 2;
    impact(self, H, t, { r, boom: 1.2, jolt: 0.5, kick: 0.25 });
    strikeHit(self, hit, H.clone(), { tint: t }, zone);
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
      const drill = cueHit(ARCHER_MOVES.eagle, "drill");
      while (time >= next * drill.tick!.every) {
        next++;
        strikeHit(self, drill, H.clone(), { yaw, tint: t });
        if (H.y > 0) sfx.swing();
      }
    },
    () => {
      touchDown(self);
      hero.scrub(1);
    },
  );
}
