import * as THREE from "three";
import type { Hit, HitAnchor, Shape, Tick } from "@/types";
import { flightGhosts, Flying } from "../../flight";
import { Foe } from "../../foe";
import { onWeapon } from "../../hits";
import { reaches } from "./area";
import { letGo } from "./hits";
import { landingAt, landingSpot } from "./targets";
import { chest, detach, run } from "../core/timing";
import type { GameHost } from "../host";
import type { Go } from "../types";
import { ball, lay, middle, placeOn } from "../../shapes";
import { clamp, forward } from "../../util";
import { openZone } from "../../zone";

export function hitFrom(self: GameHost, on: HitAnchor) {
  if (on === "body") return { p: self.heroPos.clone(), q: null };
  if (on === "spot")
    return { p: (self.landing ?? landingSpot(self, [0, 8])).clone(), q: null };
  const p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    held = self.hero?.weaponFrame(on, p, q);
  if (!p.lengthSq()) chest(self, p).add(forward(self.yaw, 0.9)); // no such weapon: at arm's length
  return { p, q: held ? q : null };
}

export function hitShape(self: GameHost, { type, on, shape }: Hit): Shape {
  const { p, q } = hitFrom(self, on);
  return q && type === "physical" && shape.kind !== "floor"
    ? placeOn(shape, p, q)
    : lay(shape, p, self.yaw);
}

export function flying(self: GameHost, h: Hit) {
  const { reach } = h.fly!,
    s = hitShape(self, h);
  return new Flying(
    h,
    s.kind === "floor" ? ball(middle(s), 0.25) : s,
    { pos: self.heroPos, yaw: self.yaw },
    h.on === "spot"
      ? (self.falls.get(h) ?? landingAt(self, reach))
      : typeof reach === "number"
        ? null
        : landingSpot(self, reach),
  );
}

export function hitGhosts(self: GameHost, h: Hit, frame: number) {
  if (!h.fly) return [{ shape: hitShape(self, h), fill: true }];
  const k = clamp((frame - h.f) / Math.max(1, (h.to ?? h.f) - h.f), 0, 1);
  return flightGhosts(
    () => flying(self, h),
    h.fly,
    k,
    (at) => self.foes.some((f) => f.alive && reaches(self, at, f)),
  );
}

export function keepStriking(
  self: GameHost,
  hit: Hit,
  { every, secs, moves }: Tick,
  go: Go,
  at = moves || hit.fly ? undefined : hitShape(self, hit),
  seen = new Set<Foe>(),
) {
  const start = () => {
    const zone =
      !hit.fly && (hit.look || hit.inside)
        ? openZone(
            self.fx,
            hit,
            () => at ?? hitShape(self, hit),
            self.def.tint,
            secs,
            moves,
          )
        : null;
    const end = () => {
      zone?.end();
      letGo(self, hit);
    };
    if (moves && zone) self.onInterrupt.push(zone.end);
    let t = every,
      left = Math.ceil(secs / every - 1e-6);
    run(
      self,
      secs,
      (_k, dt) => {
        if (go.over && !at) return end();
        zone?.step(dt, self.foes);
        if ((t += dt) < every || !left) return;
        t -= every;
        left--;
        self.due.push({ hit, go, seen, at });
        seen = new Set();
      },
      end,
    );
  };
  if (at) detach(self, start);
  else start();
}

export function followHits(self: GameHost) {
  const go = self.go,
    next = go?.left[0];
  if (!next || next.type !== "physical" || !onWeapon(next)) return;
  const shape = hitShape(self, next);
  for (const f of self.foes)
    if (f.alive && reaches(self, shape, f)) go.touched.add(f);
}
