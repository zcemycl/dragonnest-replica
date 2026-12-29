import * as THREE from "three";
import { missile, shoot } from "./shots";
import { inside } from "./targets";
import { EMBER } from "../constants";
import { after } from "../core/timing";
import type { GameHost } from "../host";

export function lobBomb(
  self: GameHost,
  from: THREE.Vector3,
  to: THREE.Vector3,
  dmg: number,
  rock = false,
) {
  const T = 1.05,
    p = from.clone(),
    target = to.clone().setY(0);
  self.fx.warn(target, 1.9, T);
  shoot(self, {
    mesh: rock
      ? missile(self, "rock", EMBER, 0.32)
      : missile(self, "orb", EMBER, 0.34),
    pos: p,
    vel: new THREE.Vector3(
      (target.x - p.x) / T,
      (0 - p.y) / T + 9 * T,
      (target.z - p.z) / T,
    ),
    gravity: 18,
    dmg,
    tint: EMBER,
    hostile: true,
    burst: 1.9,
    life: 3,
    floor: true,
    spin: rock ? 9 : 0,
  });
}

export function dropRock(
  self: GameHost,
  p: THREE.Vector3,
  dmg: number,
  delay: number,
) {
  inside(self, p);
  self.fx.warn(p, 2.2, delay + 0.25);
  after(self, delay - 0.25, () =>
    shoot(self, {
      mesh: missile(self, "rock", EMBER, 1.7),
      pos: p.clone().setY(13),
      vel: new THREE.Vector3(0, -26, 0),
      dmg,
      tint: EMBER,
      hostile: true,
      burst: 2.2,
      life: 3,
      spin: 6,
      floor: true,
      trail: 1,
      stops: true,
    }),
  );
}
