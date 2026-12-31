import * as THREE from "three";
import { cellMeshes } from "./chunks";
import { grassGeometry } from "./helpers-2";
import type { World } from "./World";

/** Grass is drawn in cells this wide. */
const CELL = 24;

export function plantGrass(
  self: World,
  places: THREE.Matrix4[],
  mat: THREE.Material,
) {
  const geometry = grassGeometry();
  const cells = cellMeshes(geometry, mat, places, CELL);
  for (const { im } of cells) {
    // the wind and your feet bend the blades a little past where they stand
    im.boundingSphere!.radius += 1;
    self.scene.add(im);
  }
  // the Mistwood's fog hides the grass far up or down the trail
  if (!self.def.mist) return;
  self.follow.push((focus) => {
    for (const { z, im } of cells)
      im.visible =
        self.mapView || Math.abs(z - focus.z) < self.def.fog[2] + CELL;
  });
}
