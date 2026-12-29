import * as THREE from "three";
import type { Hit } from "@/types";
import type { Foe } from "./foe";
import { clamp, damp, forward } from "./util";

/** Room between him and what he carries, past its own radius (m), and how fast it comes to his front. */
const FRONT = { gap: 0.44, rate: 12 };
/** Several at once keep this much of their spread (m each). */
const SPREAD = 0.3;

/** What holds foes: its power says which it can carry, and it lets them go by it. */
export type Grip = Pick<Hit, "power">;

/** The foes a hit holds in front of the hero until it lets them go. */
export class Carried {
  private readonly held = new Map<Foe, Grip>();
  private readonly was = new THREE.Vector3();
  private yaw = 0;

  /** secs: about how long it will be held. */
  take(f: Foe, hit: Grip, secs: number) {
    if (!f.carriable(hit.power ?? 3)) return;
    this.held.set(f, hit);
    f.hold(true, secs);
  }
  drop(f: Foe) {
    if (this.held.delete(f)) f.hold(false);
  }
  /** Lets go of those this hit holds, or all of them; returns them. */
  release(hit?: Grip) {
    const out = [...this.held.keys()].filter(
      (f) => !hit || this.held.get(f) === hit,
    );
    out.forEach((f) => this.drop(f));
    return out;
  }

  /** Every step, once the hero has moved: they keep their place before him and come round to his front. */
  move(dt: number, at: THREE.Vector3, yaw: number) {
    const was = forward(this.yaw),
      now = forward(yaw),
      wide = SPREAD * Math.max(0, this.held.size - 1);
    for (const f of [...this.held.keys()]) {
      if (!f.held) {
        this.held.delete(f);
        continue;
      }
      const dx = f.pos.x - this.was.x,
        dz = f.pos.z - this.was.z,
        k = 1 - Math.exp(-FRONT.rate * dt),
        side = dx * was.z - dz * was.x,
        ahead = damp(
          dx * was.x + dz * was.z,
          FRONT.gap + f.radius,
          FRONT.rate,
          dt,
        ),
        across = side + (clamp(side, -wide, wide) - side) * k;
      f.pos.set(
        at.x + now.x * ahead + now.z * across,
        Math.max(0, at.y + damp(f.pos.y - this.was.y, 0, FRONT.rate, dt)),
        at.z + now.z * ahead - now.x * across,
      );
    }
    this.was.copy(at);
    this.yaw = yaw;
  }
}
