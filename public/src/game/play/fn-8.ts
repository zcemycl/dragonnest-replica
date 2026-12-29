import * as THREE from "three";
import type { Tint } from "../types";
import { Foe, HERO_MASS } from "../foe";
import { ARENA_RADIUS } from "../world";
import { keepOut } from "../world/solids";

/** How wide the hero is against a wall, m. */
const HERO_BODY = 0.45;
import { SNIPER } from "@/constants";
import type { Solid } from "@/types";
import { solidOf } from "../bodies";
import { contact } from "../contact";
import { middle } from "../shapes";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { chest, hitstop } from "./fn-5";
import { inside } from "./fn-6";
import { shake } from "./fn-3";

export function interrupt(self: GameHost) {
  const id = self.castId || self.swingId;
  self.bow = self.dodged = self.leap = null;
  self.snipe = null;
  self.snipeAim = null;
  endSniper(self);
  if (!id || self.cut > 0) return; // the awakening's cut-in plays out
  self.timers = self.timers.filter((t) => t.owner !== id);
  self.tasks = self.tasks.filter((t) => t.owner !== id);
  for (const f of self.onInterrupt) f();
  self.onInterrupt = [];
  self.castId = self.swingId = 0;
  self.hero?.stop(); // a skill's clip gives way to nothing else
  self.rooted = false;
  self.busy = 0;
  self.attackLock = 0;
  self.airCast = false;
  self.move = null;
  self.go = null;
  self.carried.release();
}

/** Up in one of her air moves. */
export function airMoving(self: GameHost) {
  return !!self.castId && self.castId === self.airId && self.heroPos.y > 0.01;
}

export function showering(self: GameHost) {
  return !!self.castId && self.castId === self.showerId;
}

export function raiseWard(self: GameHost, hits: number, secs: number) {
  endWard(self);
  self.parries = hits;
  self.wardT = secs;
  self.wardSign = self.fx.shieldSign(() =>
    chest(self).setY(self.heroPos.y + 2.15),
  );
}

export function endWard(self: GameHost) {
  self.parries = self.wardT = 0;
  self.wardSign?.end();
  self.wardSign = null;
}

export function setWard(self: GameHost, on: boolean) {
  const s = self.def.skills
    .flatMap((k) => k.steps)
    .find((k) => k.kind === "ward");
  if (on && s) raiseWard(self, s.n ?? 1, s.dur ?? 30);
  else endWard(self);
}

export function endSniper(self: GameHost) {
  if (!self.sniper) return;
  self.sniper = null;
  if (self.hero) self.hero.stance = null;
  const slot = self.def.skills.findIndex((s) => s.anim === SNIPER.clip);
  if (slot >= 0) self.cds[slot] = self.def.skills[slot].cd;
}

export function endGuard(self: GameHost) {
  self.guardT = 0;
  if (self.hero) self.hero.guard = false;
}

export function shieldHit(self: GameHost) {
  const blue: Tint = [0xf2f8ff, 0x7ab8ff, 0x1a3a9a],
    gold: Tint = [0xffffff, 0xffd060, 0xa06a10],
    H = self.heroPos;
  const face = self.hero!.shieldFace(new THREE.Vector3()) ?? chest(self);
  self.fx.flash(face, blue, 1);
  self.fx.burst(face, 0.6, blue, 0.2);
  self.fx.light(face, blue[1], 18, 0.3);
  self.fx.sparks(face, gold, 16, 7, 0.5);
  self.fx.sparks(face, blue, 8, 5, 0.8);
  // a tiny shield-rush footfall where the force goes into the ground: a few pebble spikes and a wisp of dust, smaller than a foot
  const g = forward(self.yaw, 0.12).add(H).setY(0);
  self.fx.spikes(g, 0.11, 4, blue, true, 0.22);
  self.fx.puff(g, 2, 0.35, 0xc8b898, 1.2, 0.45);
  sfx.hit();
  shake(self, 0.14);
  hitstop(self, 0.05);
}

export function collide(self: GameHost) {
  const H = self.heroPos,
    solid = (f: Foe) => f.alive && f.pos.y < 0.5,
    heroSolid = H.y < 0.8 && !self.ended;
  const share = (mine: number, theirs: number) =>
    mine === Infinity
      ? theirs === Infinity
        ? 0.5
        : 0
      : theirs === Infinity
        ? 1
        : theirs / (mine + theirs);
  const hero = () => solidOf("hero", H, self.yaw),
    body = (f: Foe) => solidOf(f.kind, f.pos, f.yaw);
  for (let pass = 0; pass < 2; pass++) {
    // two passes settle a crowd pressed together
    for (let i = 0; i < self.foes.length; i++) {
      const a = self.foes[i];
      if (!solid(a)) continue;
      for (let j = i + 1; j < self.foes.length; j++) {
        const b = self.foes[j];
        if (!solid(b)) continue;
        const p = part(self, body(a), body(b));
        if (!p) continue;
        const ka = share(a.mass, b.mass),
          kb = share(b.mass, a.mass);
        a.pos.x -= p.x * ka;
        a.pos.z -= p.z * ka;
        b.pos.x += p.x * kb;
        b.pos.z += p.z * kb;
      }
      if (!heroSolid) continue;
      const p = part(self, hero(), body(a));
      if (!p) continue;
      const hold = !!self.sniper || (self.rooted && a.mass < Infinity),
        kh = hold ? 0 : share(HERO_MASS, a.mass),
        kf = hold ? 1 : share(a.mass, HERO_MASS);
      H.x -= p.x * kh;
      H.z -= p.z * kh;
      a.pos.x += p.x * kf;
      a.pos.z += p.z * kf;
      const r = Math.hypot(a.pos.x, a.pos.z),
        lim = ARENA_RADIUS - a.radius; // pinned at the wall: the push comes back
      if (r > lim) {
        a.pos.x *= lim / r;
        a.pos.z *= lim / r;
        const back = part(self, body(a), hero());
        if (back) {
          H.x += back.x;
          H.z += back.z;
        }
      }
    }
  }
  inside(self, H);
  keepOut(H, HERO_BODY);
  for (const f of self.foes) if (f.alive) keepOut(f.pos, f.radius, H);
}

export function part(_self: GameHost, a: Solid, b: Solid) {
  const c = contact(a, b);
  if (!c) return null;
  let x = c.n.x,
    z = c.n.z,
    flat = Math.hypot(x, z);
  if (flat < 1e-3) {
    // one is on top of the other: part them by their middles
    const d = middle(b).sub(middle(a));
    x = d.x || 1;
    z = d.z;
    flat = 1;
    const l = Math.hypot(x, z);
    x /= l;
    z /= l;
  } else {
    x /= flat;
    z /= flat;
  }
  const d = Math.min(c.depth / Math.max(flat, 0.3), 1);
  return { x: x * d, z: z * d };
}
