import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "./props";
import { meadowHeight } from "./meadow";
import { plaza } from "./world/village-ground";
import { forest, type Band } from "./world/forest";
import { seeded } from "./util";

/** The woods round the camp's village. */
const FOREST: Band[] = [
  ["village-pine", 8, 70, 20, 30],
  ["village-grove", 8, 60, 28, 40],
  ["village-pine", 12, 90, 37, 52],
  ["village-grove", 13, 70, 48, 66],
];

/** [prop, height m, x, z, yaw, casts into the fight camp's shadow] */
type Spot = [PropId, number, number, number, number, boolean?];

/**
 * The camp in the abandoned village. The middle and the way toward the camera stay clear:
 * the two characters stand by the fire and a pick walks forward.
 */
const SPOTS: Spot[] = [
  // by the fire
  ["village-campfire", 0.45, 0, -0.9, 0, true],
  ["village-bench", 0.7, -1.3, -2.1, 0.45, true],
  ["village-bench", 0.65, 1.5, -2, -0.5, true],
  // the edge of the camp
  ["village-lamp", 2.5, -2.9, -1.6, 0.5, true],
  ["village-lamp", 2.5, 3, -1.8, -0.5, true],
  ["village-barrels", 1.05, -3.9, 0, 0.8, true],
  ["village-cart", 1.5, 4.2, -0.5, -0.7, true],
  ["village-well", 2.3, 3.6, -4.4, -0.3],
  ["village-wall", 0.9, -4.4, -4.6, 0.2],
  ["village-wall", 0.8, 6.6, -3.4, -0.4],
  ["village-ferns", 0.6, -3.1, 1.6, 0.3],
  ["village-ferns", 0.55, 3.3, 1.5, 2],
  ["village-ferns", 0.7, -5.2, -2.2, 1],
  ["village-ferns", 0.7, 5.4, -2.4, 4],
  ["village-rocks", 0.6, -4.3, 2, 1.4],
  ["village-rocks", 0.7, 4.6, 1.6, 0.2],
  // the village behind
  ["village-tree", 7.5, -6.4, -6, 0.6],
  ["village-cottage", 5.4, -5, -12, 0.4],
  ["village-chapel", 8.4, 6.4, -12.5, -0.45],
  ["village-ruin", 4.2, 0.4, -16, 0.1],
  ["village-gate", 4.2, 9.5, -7.5, -0.8],
  ["village-stall", 2.8, -9.5, -8.5, 0.8],
  ["village-windmill", 12, -11, -25, 0.35],
  ["village-cottage", 6, 12, -18, -0.7],
  ["village-ruin", 5.5, -13, -18, 0.8],
  ["village-graves", 1.3, 7.2, -6.8, -0.5],
  ["village-scarecrow", 2.2, -4.6, -7, 0.4],
  ["village-snag", 8, 10.5, -11, 0],
  ["village-snag", 9, -12, -13, 2],
  ["village-tree", 9, 15, -26, 1],
  ["village-tree", 10, -18, -30, 3],
  ["village-tree", 11, 5, -40, 5],
  ["village-snag", 9, -8, -36, 1],
];

/** Stands the village round the camp. Anything whose model did not load is left out. */
export function dressLobby(scene: THREE.Scene) {
  plaza(scene, 8, 3.6);
  for (const [id, height, x, z, yaw, near] of SPOTS) {
    const o = cloneProp(id, height);
    if (!o) continue;
    o.position.set(x, meadowHeight(x, z) - 0.04, z);
    o.rotation.y = yaw;
    if (!near) o.traverse((m) => (m.castShadow = false));
    scene.add(o);
  }
  const r = seeded(5);
  forest(
    scene,
    meadowHeight,
    FOREST,
    (a, b) => a + (b - a) * r(),
    // none between the camera and the camp, over a house, or hiding the windmill
    (x, z) =>
      z < 2 &&
      !(Math.abs(x + 11) < 5 && z > -27) &&
      SPOTS.every(([, h, sx, sz]) => h < 2 || Math.hypot(x - sx, z - sz) > 5),
  );
}
