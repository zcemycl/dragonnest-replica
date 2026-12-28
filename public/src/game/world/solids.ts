import type * as THREE from "three";

/** A post standing in the fight circle: nothing walks or flies through it below `top` metres. */
export type Obstacle = { x: number; z: number; r: number; top: number };

/** Those of the arena now built. buildWorld empties it. */
export const SOLIDS: Obstacle[] = [];

/** Whether a point is inside one of them. */
export const blocked = (p: THREE.Vector3, pad = 0) =>
  SOLIDS.some(
    (o) => p.y < o.top && Math.hypot(p.x - o.x, p.z - o.z) < o.r + pad,
  );

/**
 * Puts a body of this radius back outside whatever it walked into. With somewhere to go, it also
 * slips round the side nearer to it, so a monster does not stand pushing at a wall.
 */
export function keepOut(
  p: THREE.Vector3,
  radius: number,
  goal?: THREE.Vector3,
) {
  for (const o of SOLIDS) {
    if (p.y >= o.top) continue;
    const dx = p.x - o.x,
      dz = p.z - o.z,
      d = Math.hypot(dx, dz),
      min = o.r + radius;
    if (d >= min) continue;
    const nx = d > 1e-4 ? dx / d : 1,
      nz = d > 1e-4 ? dz / d : 0,
      deep = min - d;
    p.x = o.x + nx * min;
    p.z = o.z + nz * min;
    if (!goal) continue;
    const side = nx * (goal.z - p.z) - nz * (goal.x - p.x) < 0 ? -1 : 1;
    p.x -= nz * side * deep;
    p.z += nx * side * deep;
  }
}
