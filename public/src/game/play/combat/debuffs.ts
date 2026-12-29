import * as THREE from "three";
import { SHOCK } from "@/constants";
import type { DebuffId } from "@/types";
import { sfx } from "../../audio";
import type { Foe } from "../../foe";
import { strikeFoe } from "./strike";
import type { GameHost } from "../host";
import type { Tint } from "../../types";
import { forward, rand } from "../../util";

interface Debuff {
  /** Seconds it stays, and between its strikes. */
  secs: number;
  every: number;
  /** How the foe shows it. */
  mark(f: Foe, on: boolean): void;
  strike(self: GameHost, f: Foe): void;
  /** A move spends it: what befalls all who carried it. */
  burst(self: GameHost, foes: Foe[]): void;
}

const BLUE: Tint = [0xe8f2ff, 0x3d6bff, 0x101a6a];

/** A hit's debuff goes on the foe it strikes, or starts its time again. */
export const DEBUFFS: Record<DebuffId, Debuff> = {
  shock: {
    secs: SHOCK.secs,
    every: SHOCK.every,
    mark: (f, on) => (f.rig.glow.uShock.value = on ? SHOCK.shade : 0),
    strike: stroke,
    burst: thunder,
  },
};

export function afflict(self: GameHost, f: Foe, id: DebuffId) {
  if (self.quiet || !f.alive) return;
  const d = DEBUFFS[id],
    had = f.debuffs[id];
  f.debuffs[id] = { t: 0, next: had ? had.next - had.t : d.every };
  d.mark(f, true);
}

export function cleanse(f: Foe, id: DebuffId) {
  delete f.debuffs[id];
  DEBUFFS[id].mark(f, false);
}

/** Every foe that carries it, wherever it stands, loses it at once. */
export function setOff(self: GameHost, id: DebuffId) {
  if (self.quiet) return;
  const struck = self.foes.filter((f) => f.alive && f.debuffs[id]);
  struck.forEach((f) => cleanse(f, id));
  if (struck.length) DEBUFFS[id].burst(self, struck);
}

/** Each frame: counts the debuffs down and lets their strikes go. */
export function stepDebuffs(self: GameHost, dt: number) {
  for (const f of self.foes)
    for (const id of Object.keys(f.debuffs) as DebuffId[]) {
      const s = f.debuffs[id]!,
        d = DEBUFFS[id];
      s.t += dt;
      if (f.alive && s.t >= s.next - 1e-6) {
        s.next += d.every;
        d.strike(self, f);
      }
      if (!f.alive || s.t >= d.secs - 1e-6) cleanse(f, id);
    }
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

/** Lightning Explosion's: one great thunder out of the sky on each. */
function thunder(self: GameHost, foes: Foe[]) {
  const { fx } = self;
  for (const f of foes) {
    for (let i = 0; i < 3; i++) fx.bolt(f.pos, 16, BLUE, 0.5, 0.3 + i * 0.08);
    fx.burst(f.center(), 2.2, BLUE, 0.35);
    fx.ring(f.pos, 2.6, BLUE, 0.45);
    fx.flash(f.center(), BLUE, 3);
    fx.sparks(f.center(), BLUE, 18, 9, 1);
    fx.light(f.center(), BLUE[1], 90, 0.45);
    jolt(self, f, SHOCK.thunder, f.pos);
  }
  sfx.zap(0.6);
  sfx.boom(1.5);
}
