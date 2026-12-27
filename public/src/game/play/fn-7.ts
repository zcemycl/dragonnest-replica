import * as THREE from "three";
import type { Tint } from "../types";
import { Foe, type Reaction } from "../foe";
import { HIT_TYPES, XRAY_COLORS } from "@/constants";
import type { HitType, Shape } from "@/types";
import { touches } from "../bodies";
import { clipFrames } from "../debug";
import { iframesInPlay, within } from "../iframes";
import { pillar } from "../shapes";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { Blow, Pop } from "./defs-1";
import { HELD, FOLLOW_REACH } from "./defs-2";
import { heroAlive, shake as shakeHero } from "./fn-3";
import { hitstop, run } from "./fn-5";
import { inside, powerOf, reach, strikeFoe } from "./fn-6";
import { shooting } from "./fn-10";

export function react(
  self: GameHost,
  f: Foe,
  re: Reaction,
  c: THREE.Vector3,
  tint: Tint,
  power: number,
) {
  const fx = self.fx,
    w = f.weight,
    tag = (text: string, color: Pop["color"], gap = 0) => {
      if (gap && self.time - (self.tagT.get(f) ?? -9) < gap) return;
      self.tagT.set(f, self.time);
      self.pops.push({
        p: c.clone().setY(c.y + 1.1),
        t: 0,
        text,
        crit: false,
        hostile: false,
        dx: 0,
        color,
      });
    };
  const steel: Tint = [0xffffff, 0xd8dce8, 0x6a7080],
    amber: Tint = [0xfff0c0, 0xff9a2a, 0xa03a08];
  switch (re) {
    case "armor":
      fx.sparks(c, steel, power === 1 ? 6 : 12, 6, 0.4);
      sfx.clank();
      feel(
        self,
        power === 1 ? 0.016 : power === 2 ? 0.045 : 0.07,
        power === 1 ? 0.04 : 0.2,
      );
      tag(w === "boss" ? "Unstoppable" : "Armor", "steel", 1.6);
      break;
    case "flinch":
      feel(self, 0.03, 0.08);
      break;
    case "juggle":
      fx.sparks(c, tint, 5, 4, 0.8);
      feel(self, 0.045, 0.1);
      break;
    case "stagger":
      fx.burst(c, f.radius * 1.4, amber, 0.25);
      fx.sparks(c, amber, 14, 7, 0.6);
      sfx.hit(true);
      feel(self, 0.08, 0.3);
      tag("Stagger!", "amber");
      break;
    case "launch":
      if (w === "big") {
        fx.burst(c, f.radius * 1.6, amber, 0.3);
        fx.ring(f.pos, f.radius * 2.4, tint, 0.4);
        sfx.hit(true);
        feel(self, 0.1, 0.4);
        tag("Launch!", "gold");
      } else feel(self, 0.055, 0.18);
      break;
    case "knockdown":
      fx.burst(c, f.radius * 1.5, amber, 0.3);
      fx.puff(f.pos, 10, 2.2);
      fx.decal("crack", f.pos, f.radius * 2, tint[1], 1.4);
      sfx.hit(true);
      feel(self, 0.1, 0.45);
      tag("Down!", "gold");
      break;
    case "kill":
      feel(self, w === "small" ? 0.05 : 0.12, w === "small" ? 0.15 : 0.5);
      break;
  }
}

export function feel(self: GameHost, stop: number, shake: number) {
  hitstop(self, stop);
  shakeHero(self, shake);
}

export function area(
  self: GameHost,
  p: THREE.Vector3,
  r: number,
  dmg: number,
  o: Omit<Blow, "from"> & { from?: THREE.Vector3 },
) {
  return strike(self, pillar(p, r), dmg, { ...o, from: o.from ?? p });
}

export function strike(self: GameHost, shape: Shape, dmg: number, o: Blow) {
  shown(self, shape, o.life ?? 0.45, o.type);
  let n = 0;
  for (const f of self.foes) {
    if (!f.alive || o.seen?.has(f)) continue;
    if (!reaches(self, shape, f) && !follows(self, o, f)) continue;
    o.seen?.add(f);
    const carry = typeof o.grip === "object" ? o.grip : null;
    if (!o.grip) self.carried.drop(f);
    strikeFoe(
      self,
      f,
      dmg,
      o.from,
      o.launch ?? 0,
      o.push ?? 3,
      o.tint,
      o.power ?? powerOf(self, o.launch ?? 0, o.push ?? 3),
      carry ? HELD : o.throw,
    );
    if (carry) self.carried.take(f, carry.hit, carry.secs);
    n++;
  }
  if (n) {
    sfx.hit(o.heavy);
    self.post.kick(o.heavy ? 0.13 : 0.035);
    if (o.heavy) feel(self, 0.05, 0.2);
  } // a heavy skill keeps its weight whatever it hits
  return n;
}

export function follows(self: GameHost, o: Blow, f: Foe) {
  const dx = f.pos.x - self.heroPos.x,
    dz = f.pos.z - self.heroPos.z;
  return !!o.follow?.has(f) && Math.hypot(dx, dz) < FOLLOW_REACH + f.radius;
}

export function reaches(_self: GameHost, shape: Shape, f: Foe) {
  return touches(shape, f.kind, f.pos, f.yaw);
}

export function shown<T extends Shape>(
  self: GameHost,
  shape: T,
  life = 0.08,
  type: HitType = "physical",
) {
  self.debugTools.xray.flash(shape, HIT_TYPES[type].hex, life);
  return shape;
}

export function pressIn(self: GameHost) {
  const room = reach(self, 3.5),
    press = room < Infinity ? clamp(room - 0.8, 0, 0.6) : 0;
  if (press > 0)
    run(self, 0.14, (_k, dt) => {
      self.heroPos.add(forward(self.yaw, (press / 0.14) * dt));
      inside(self, self.heroPos);
    });
}

export function exposed(self: GameHost) {
  const hero = self.hero;
  if (!hero || !heroAlive(self) || self.safe > 0) return false;
  const key = hero.moveKey ?? hero.currentClip;
  return !within(iframesInPlay(key), hero.currentAt * clipFrames(key));
}

export function reachesHero(self: GameHost, shape: Shape) {
  return exposed(self) && touches(shape, "hero", self.heroPos, self.yaw);
}

export function foeBlow(self: GameHost, shape: Shape, life = 0.4) {
  if (self.quiet) return false;
  self.debugTools.xray.flash(shape, XRAY_COLORS.foeBlow, life);
  return reachesHero(self, shape);
}

export function acting(self: GameHost) {
  return !!(self.castId || self.swingId || self.sniper) || shooting(self);
}
