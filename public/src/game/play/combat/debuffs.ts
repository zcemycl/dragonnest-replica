import * as THREE from "three";
import { FAINT, SHOCK } from "@/constants";
import type { DebuffId } from "@/types";
import { sfx } from "../../audio";
import { Shape } from "../../particles/types";
import type { Foe } from "../../foe";
import { strikeFoe } from "./strike";
import type { GameHost } from "../host";
import type { Tint } from "../../types";
import { forward, rand } from "../../util";

interface Debuff {
  /** Seconds it stays, and between its strikes. */
  secs: number;
  every: number;
  /** Whether this foe can have it now; left out, any can. */
  takes?(f: Foe): boolean;
  /** Whether it goes on; left out, until its time is up. */
  lasts?(f: Foe): boolean;
  /** How the foe shows it, and what it does to it as it lands. */
  mark(f: Foe, on: boolean): void;
  /** Each frame it stays. */
  each?(self: GameHost, f: Foe): void;
  /** Said over the foe as it lands. */
  tag?: string;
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
  faint: {
    secs: FAINT.secs,
    every: FAINT.every,
    // on its feet and reeling, or floored: not one in the air, nor a boss
    takes: (f) =>
      f.kind !== "boss" && ["stagger", "down", "rise"].includes(f.state),
    lasts: (f) => f.state === "stagger", // a lift or a throw wakes it
    mark: (f, on) => {
      if (!on) return void (f.rig.body.rotation.z = 0);
      f.rise.set(0, 0, 0);
      f.go("stagger"); // the kick's shove still slides it
    },
    each: reel,
    tag: "Fainted!",
    strike: daze,
    burst: () => {},
  },
};

export function afflict(self: GameHost, f: Foe, id: DebuffId) {
  const d = DEBUFFS[id];
  if (self.quiet || !f.alive || (d.takes && !d.takes(f))) return;
  const had = f.debuffs[id];
  f.debuffs[id] = { t: 0, next: had ? had.next - had.t : d.every };
  d.mark(f, true);
  if (d.tag)
    self.pops.push({
      p: f.center().setY(f.pos.y + f.rig.spec.scale * 2.1),
      t: 0,
      text: d.tag,
      crit: false,
      hostile: false,
      dx: 0,
      color: "gold",
    });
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
      d.each?.(self, f);
      if (f.alive && s.t >= s.next - 1e-6) {
        s.next += d.every;
        d.strike(self, f);
      }
      if (!f.alive || s.t >= d.secs - 1e-6 || (d.lasts && !d.lasts(f)))
        cleanse(f, id);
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

/** A fainted foe reels on its feet: it sways, and staggers again each time the last one is over. */
function reel(self: GameHost, f: Foe) {
  if (!f.rig.playing) f.rig.play("hurt", 0.7);
  f.rig.body.rotation.z = Math.sin(self.time * FAINT.rate) * FAINT.sway;
}

/** The stars circling a fainted foe's head, laid anew each time. */
function daze(self: GameHost, f: Foe) {
  const size = f.rig.spec.scale,
    r = FAINT.ring * size;
  for (let i = 0; i < FAINT.stars; i++) {
    const a = (self.time * FAINT.spin + i / FAINT.stars) * Math.PI * 2;
    self.fx.glow.emit({
      x: f.pos.x + Math.sin(a) * r,
      y: f.pos.y + FAINT.head[f.heavy ? "big" : "small"] * size,
      z: f.pos.z + Math.cos(a) * r,
      life: FAINT.every * 3,
      size: 0.42 * size,
      color: self.fx.c.set(0xffd84a),
      gain: 2.4,
      shape: Shape.Star,
    });
  }
}
