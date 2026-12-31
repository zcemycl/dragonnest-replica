import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "../props";
import { TAU } from "../util";
import { cellMeshes } from "./chunks";

/** [prop, height m, how many, nearest radius, farthest radius] */
export type Band = [PropId, number, number, number, number];

/** Trees are drawn in cells this wide, so those off screen cost nothing. */
const CELL = 30;

type Ground = (x: number, z: number) => number;

/** Rings of trees round the middle. `clear` says where one must not stand. */
export function forest(
  scene: THREE.Scene,
  height: Ground,
  bands: Band[],
  R: (a: number, b: number) => number,
  clear: (x: number, z: number) => boolean,
) {
  const up = new THREE.Vector3(0, 1, 0);
  for (const [id, tall, count, from, to] of bands) {
    const src = cloneProp(id, tall);
    if (!src) continue;
    src.updateMatrixWorld(true);
    const places: THREE.Matrix4[] = [];
    for (let i = 0; i < count; i++) {
      // evenly round the circle, jittered, so no side is left bare
      const an = ((i + R(0.1, 0.9)) / count) * TAU,
        d = R(from, to),
        k = R(0.75, 1.3),
        x = Math.sin(an) * d,
        z = Math.cos(an) * d;
      if (!clear(x, z)) continue;
      places.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, height(x, z) - 0.15, z),
          new THREE.Quaternion().setFromAxisAngle(up, R(0, TAU)),
          new THREE.Vector3(k, k, k),
        ),
      );
    }
    src.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const { im } of cellMeshes(
        o.geometry,
        o.material,
        places,
        CELL,
        o.matrixWorld,
      )) {
        im.userData.shared = true;
        scene.add(im);
      }
    });
  }
}
