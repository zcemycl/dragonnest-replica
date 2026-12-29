import * as THREE from "three";
import type { Hit } from "@/types";
import { strike } from "./area";
import { blowOfHit } from "./hits";
import type { GameHost } from "../host";
import type { Blow } from "../types";
import { lay } from "../../shapes";

/** A blow a move's own code fires: the hit's shape laid from `at`, his way or `yaw`, unless the code gives the shape. */
export function strikeHit(
  self: GameHost,
  hit: Hit,
  at: THREE.Vector3,
  { yaw = self.yaw, ...o }: Partial<Blow> & { yaw?: number } = {},
  shape = lay(hit.shape, at, yaw),
) {
  return strike(self, shape, hit.dmg, { ...blowOfHit(self, hit, at), ...o });
}
