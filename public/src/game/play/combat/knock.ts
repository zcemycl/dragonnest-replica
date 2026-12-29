import * as THREE from "three";
import type { GameHost } from "../host";

/** Sent sliding away from where the blow came from, this fast (m/s). */
export function knockFrom(self: GameHost, from: THREE.Vector3, speed: number) {
  self.knock
    .copy(self.heroPos)
    .sub(from)
    .setY(0)
    .normalize()
    .multiplyScalar(speed);
}
