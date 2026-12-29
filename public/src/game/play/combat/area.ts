import * as THREE from "three";
import { HIT_TYPES } from "@/constants";
import type { HitType, Shape } from "@/types";
import { sfx } from "../../audio";
import { touches } from "../../bodies";
import { Foe } from "../../foe";
import { feel, powerOf, strikeFoe } from "./strike";
import { inside, reach } from "./targets";
import { FOLLOW_REACH, HELD } from "../constants";
import { run } from "../core/timing";
import type { GameHost } from "../host";
import type { Blow } from "../types";
import { pillar } from "../../shapes";
import { clamp, forward } from "../../util";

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
      carry ? { ...HELD, debuff: o.throw?.debuff } : o.throw,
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
