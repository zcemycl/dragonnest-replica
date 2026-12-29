import * as THREE from "three";
import { sfx } from "../../audio";
import { shake } from "../core/timing";
import type { GameHost } from "../host";
import type { Tint } from "../../types";

/** A body coming down or ramming in: a ring, dust, the thud, and by default a crack in the ground. */
export function impact(
  self: GameHost,
  at: THREE.Vector3,
  t: Tint,
  {
    r,
    ring = 1.2,
    crack = true,
    puff = 12,
    spread = 1.8,
    boom = 1,
    jolt,
    kick,
  }: {
    r: number;
    /** The ring's size, of r. */
    ring?: number;
    crack?: boolean;
    puff?: number;
    spread?: number;
    boom?: number;
    /** The camera's shake, and the screen's punch. */
    jolt: number;
    kick: number;
  },
) {
  const { fx } = self;
  if (crack) fx.decal("crack", at, r, t[1], 0.9);
  fx.ring(at, r * ring, t, 0.35);
  fx.puff(at, puff, spread);
  sfx.boom(boom);
  shake(self, jolt);
  self.post.kick(kick);
}
