import * as THREE from "three";
import { SHOCK } from "@/constants";
import type { Tint } from "../types";
import type { Foe } from "../foe";
import { sfx } from "../audio";
import { forward, rand } from "../util";
import type { GameHost } from "./host";
import { strikeFoe } from "./fn-6";

const BLUE: Tint = [0xe8f2ff, 0x3d6bff, 0x101a6a];

/** Puts the debuff on a foe, or starts its time again. */
export function shockFoe(self: GameHost, f: Foe) {
  if (self.quiet || !f.alive) return;
  f.shock = { t: 0, next: f.shock ? f.shock.next - f.shock.t : SHOCK.every };
  f.rig.glow.uShock.value = SHOCK.shade;
}

/** A strike on a foe: it breaks off whatever it was doing. A boss shrugs it off and only takes the damage. */
function jolt(self: GameHost, f: Foe, dmg: number, from: THREE.Vector3) {
  strikeFoe(self, f, dmg, from, 0, 0, BLUE, 2, {
    effect: "stagger",
    launch: 0,
    push: 0,
  });
  if (!f.alive || f.kind === "boss") return;
  if (!(f.attacking || f.state === "move")) return;
  f.vel.set(0, 0, 0);
  f.go("stagger");
  f.rig.play("hurt", 0.45);
}

/** The strike on the one that carries it, the crackle round its feet, and the arc along the ground to another. */
function stroke(self: GameHost, f: Foe) {
  const { fx } = self,
    at = f.pos.clone().setY(0.15);
  fx.bolt(f.pos, 6, BLUE, 0.2);
  fx.flash(f.center(), BLUE, 1.2);
  for (let i = 0; i < 4; i++)
    fx.fork(at, forward(rand(Math.PI * 2), rand(1, 2)).add(at), BLUE, 0.2);
  sfx.zap(0.25);
  jolt(self, f, SHOCK.dmg, f.pos);

  let other: Foe | null = null,
    near: number = SHOCK.arc.reach;
  for (const o of self.foes) {
    const d = Math.hypot(o.pos.x - at.x, o.pos.z - at.z) - o.radius;
    if (o !== f && o.alive && d < near) [other, near] = [o, d];
  }
  if (!other) return;
  const to = other.pos.clone().setY(0.15);
  fx.fork(at, to, BLUE, 0.35);
  fx.fork(at, to, BLUE, 0.25);
  fx.sparks(to, BLUE, 10, 6, 0.7);
  jolt(self, other, SHOCK.arc.dmg, at);
}

/** Each frame: counts the debuffs down and lets their strikes go. */
export function stepShocks(self: GameHost, dt: number) {
  for (const f of self.foes) {
    const s = f.shock;
    if (!s) continue;
    s.t += dt;
    if (f.alive && s.t >= s.next - 1e-6) {
      s.next += SHOCK.every;
      stroke(self, f);
    }
    if (!f.alive || s.t >= SHOCK.secs - 1e-6) clearShock(f);
  }
}

export function clearShock(f: Foe) {
  f.shock = null;
  f.rig.glow.uShock.value = 0;
}
