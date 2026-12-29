import type { Solid } from "@/types";
import { solidOf } from "../../bodies";
import { contact } from "../../contact";
import { Foe, HERO_MASS } from "../../foe";
import { inside } from "./targets";
import type { GameHost } from "../host";
import { middle } from "../../shapes";
import { ARENA_RADIUS } from "../../world";
import { keepOut } from "../../world/solids";

/** How wide the hero is against a wall, m. */
const HERO_BODY = 0.45;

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
