import * as THREE from "three";
import { AIR_RAIN, ARROW_SHOWER, BOW, SHOT_RADIUS, SNIPER } from "@/constants";
import type { Hit } from "@/types";
import { sfx } from "../../audio";
import { missile, shoot } from "../combat/shots";
import { takeAim } from "../core/aim";
import { chest } from "../core/timing";
import type { GameHost } from "../host";
import type { Shot } from "../types";
import type { Tint } from "../../types";
import { forward } from "../../util";

/** Where her arrows leave from. */
export function bowPoint(self: GameHost) {
  return (
    self.hero!.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
    chest(self).add(forward(self.yaw, 0.7))
  );
}

/**
 * An arrow in the air, doing what its hit says. The hit's ball is the burst where the arrow stops, or what it touches on
 * the way for one that goes through.
 */
export function arrowShot(
  self: GameHost,
  hit: Hit,
  {
    size,
    tint = self.def.tint,
    pierce = false,
    ...rest
  }: Partial<Omit<Shot, "pierce">> &
    Pick<Shot, "pos" | "vel"> & { size: number; pierce?: boolean },
) {
  const r = hit.shape.kind === "floor" ? SHOT_RADIUS.hero : hit.shape.size[0];
  shoot(self, {
    mesh: missile(self, "arrow", tint, size),
    dmg: hit.dmg,
    tint,
    launch: hit.launch,
    throw: hit,
    power: hit.power ?? 3,
    burst: pierce ? 0.9 : r,
    ...(pierce && { r, pierce: new Set() }),
    ...rest,
  });
}

export function looseArrow(
  self: GameHost,
  hit: Hit,
  {
    speed = BOW.speed,
    size = 1,
    life = BOW.life,
    pierce = false,
    tint = self.def.tint,
  }: {
    speed?: number;
    size?: number;
    life?: number;
    pierce?: boolean;
    tint?: Tint;
  } = {},
) {
  const p = bowPoint(self);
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
  self.fx.flash(p, tint, 0.6 * size);
  arrowShot(self, hit, {
    pos: p,
    vel: vel.setLength(speed),
    size,
    tint,
    life,
    pierce,
    trail: pierce ? 6 : 1,
  });
}

export function rainArrow(self: GameHost, i: number, hit: Hit) {
  const { near, far, side, speed, size } = AIR_RAIN,
    p = bowPoint(self),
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
  arrowShot(self, hit, {
    pos: p,
    vel: to.sub(p).setLength(speed),
    size,
    trail: 1,
    floor: true,
  });
}

export function showerArrow(self: GameHost, i: number, hit: Hit) {
  const { range, spread, flight, gravity, size } = ARROW_SHOWER,
    p = bowPoint(self),
    // evenly over the whole circle: each arrow a spot of its own on a sunflower spiral, out of order
    spot = (i * 37) % 100,
    to = forward(self.yaw, range)
      .add(self.heroPos)
      .add(forward(spot * 2.4, spread * Math.sqrt((spot + 0.5) / 100))),
    vel = to.sub(p).divideScalar(flight);
  vel.y = -p.y / flight + (gravity * flight) / 2;
  if (i % 3 === 0) sfx.shot(); // 20 a second would be one long noise
  arrowShot(self, hit, {
    pos: p,
    vel,
    size,
    gravity,
    life: flight * 2,
    trail: 1,
    floor: true,
    lob: true,
  });
}
