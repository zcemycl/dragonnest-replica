import * as THREE from "three";
import type { Tint } from "../types";
import type { Throw } from "@/types";
import { type Action } from "../rig";
import { BOW, SNIPER, AIR_RAIN, ARROW_SHOWER } from "@/constants";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { ARROW_STAGGER, ARROW_THROW } from "./defs-2";
import { chest, takeAim } from "./fn-5";
import { missile, shoot } from "./fn-10";

export function looseArrow(
  self: GameHost,
  {
    dmg = BOW.dmg,
    speed = BOW.speed,
    size = 1,
    life = BOW.life,
    pierce = false,
    tint = self.def.tint,
    float = false,
    thrown = float ? ARROW_THROW : ARROW_STAGGER,
  }: {
    dmg?: number;
    speed?: number;
    size?: number;
    life?: number;
    pierce?: boolean;
    tint?: Tint;
    float?: boolean;
    /** What a hit does to the foe. */
    thrown?: Throw;
  } = {},
) {
  const t = tint,
    p =
      self.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
      chest(self).add(forward(self.yaw, 0.7));
  takeAim(self); // she may have walked on since the click
  const to = self.aimed.clone();
  if (pierce) {
    // along the crosshair, so that it also strikes the foes far behind the first
    const near = Math.hypot(to.x - p.x, to.z - p.z);
    to.add(forward(self.camYaw, Math.max(0, SNIPER.meet - near)));
    if (to.y < p.y + 1) to.y = p.y;
  }
  const vel = to.sub(p),
    ahead = forward(self.yaw, 1);
  if (vel.dot(ahead) < 1) vel.copy(ahead); // aimed at her own feet: straight on
  sfx.shot();
  self.fx.flash(p, t, 0.6 * size);
  shoot(self, {
    mesh: missile(self, "arrow", t, size),
    launch: float ? BOW.lift : 0,
    throw: thrown,
    power: 2,
    pos: p,
    vel: vel.setLength(speed),
    dmg,
    tint: t,
    burst: 0.9,
    life,
    trail: pierce ? 6 : 1,
    pierce: pierce ? new Set() : undefined,
  });
}

export function rainArrow(self: GameHost, i: number, dmg: number) {
  const { near, far, side, speed, size, burst } = AIR_RAIN,
    p =
      self.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
      chest(self).add(forward(self.yaw, 0.7)),
    // two irrational steps: no two arrows share a spot and no corner is left bare
    to = forward(self.yaw, near + (far - near) * ((i * 0.7548776662) % 1))
      .add(
        forward(
          self.yaw + Math.PI / 2,
          side * (((i * 0.5698402911 + 0.5) % 1) * 2 - 1),
        ),
      )
      .add(self.heroPos)
      .setY(0);
  sfx.shot();
  shoot(self, {
    mesh: missile(self, "arrow", self.def.tint, size),
    launch: 0,
    throw: ARROW_STAGGER,
    power: 2,
    pos: p,
    vel: to.sub(p).setLength(speed),
    dmg,
    tint: self.def.tint,
    burst,
    trail: 1,
    floor: true,
  });
}

export function showerArrow(self: GameHost, i: number, dmg: number) {
  const { range, spread, flight, gravity, size, burst } = ARROW_SHOWER,
    p =
      self.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
      chest(self).add(forward(self.yaw, 0.7)),
    // evenly over the whole circle: each arrow a spot of its own on a sunflower spiral, out of order
    spot = (i * 37) % 100,
    to = forward(self.yaw, range)
      .add(self.heroPos)
      .add(forward(spot * 2.4, spread * Math.sqrt((spot + 0.5) / 100))),
    vel = to.sub(p).divideScalar(flight);
  vel.y = -p.y / flight + (gravity * flight) / 2;
  if (i % 3 === 0) sfx.shot(); // 20 a second would be one long noise
  shoot(self, {
    mesh: missile(self, "arrow", self.def.tint, size),
    launch: 0,
    throw: ARROW_STAGGER,
    power: 2,
    pos: p,
    vel,
    gravity,
    dmg,
    tint: self.def.tint,
    burst,
    life: flight * 2,
    trail: 1,
    floor: true,
    lob: true,
  });
}

export function attackActs(self: GameHost): Action[] {
  return self.def.weapon === "mace"
    ? ["bashA", "bashB", "bashC", "finish"]
    : ["swingA", "swingB", "swingA", "over"];
}
