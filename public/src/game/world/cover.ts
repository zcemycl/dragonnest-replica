import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "../props";
import { SOLIDS } from "./solids";
import { World } from "./World";

/**
 * [prop, height m, x, z, yaw, solid radius]. A radius of 0 is measured from the model. The middle and
 * the places the hero starts stay open.
 */
export type Cover = [PropId, number, number, number, number, number];

const COVER: Cover[] = [
  ["village-cottage", 5.6, -12, 7, 2.1, 0],
  ["village-ruin", 4.2, 12.5, -7, -1.1, 0],
  ["village-well", 2.8, 8, 9, 0.4, 0],
  ["village-well", 2.6, -8, -13.5, 2.6, 0],
  // a tree is only solid at its trunk
  ["village-tree", 8, -15.5, -4.5, 1, 1.1],
  ["village-tree", 7.5, 15.5, 8, 4, 1.05],
  ["village-tree", 8.5, 1.5, 16.5, 2.5, 1.15],
];

/** Things in the square to put between yourself and a monster. */
export function cover(self: World, list = COVER) {
  for (const [id, height, x, z, yaw, trunk] of list) {
    const o = cloneProp(id, height);
    if (!o) continue;
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()),
      r = trunk || Math.min(size.x, size.z) * 0.48;
    o.position.set(x, self.height(x, z) - 0.05, z);
    o.rotation.y = yaw;
    // its own materials, so it alone can be seen through
    const fade: THREE.Material[] = [];
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      m.material = m.material.clone();
      fade.push(m.material);
    });
    self.scene.add(o);
    SOLIDS.push({ x, z, r, top: height * 0.85 });
    self.occluders.push({
      o,
      x,
      z,
      r: Math.max(size.x, size.z) * 0.45,
      fade,
    });
  }
}
