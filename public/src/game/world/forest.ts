import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "../props";
import { TAU } from "../util";

/** [prop, height m, how many, nearest radius, farthest radius] */
export type Band = [PropId, number, number, number, number];

/** Quarters of the circle, each its own draw call, so trees behind the camera are not drawn. */
const QUARTERS = 4;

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
    const quarters: THREE.Matrix4[][] = Array.from(
      { length: QUARTERS },
      () => [],
    );
    for (let i = 0; i < count; i++) {
      // evenly round the circle, jittered, so no side is left bare
      const an = ((i + R(0.1, 0.9)) / count) * TAU,
        d = R(from, to),
        k = R(0.75, 1.3),
        x = Math.sin(an) * d,
        z = Math.cos(an) * d;
      if (!clear(x, z)) continue;
      quarters[Math.floor((an / TAU) * QUARTERS) % QUARTERS].push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, height(x, z) - 0.15, z),
          new THREE.Quaternion().setFromAxisAngle(up, R(0, TAU)),
          new THREE.Vector3(k, k, k),
        ),
      );
    }
    src.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const places of quarters) {
        if (!places.length) continue;
        const im = new THREE.InstancedMesh(
            o.geometry,
            o.material,
            places.length,
          ),
          m = new THREE.Matrix4();
        places.forEach((p, i) =>
          im.setMatrixAt(i, m.multiplyMatrices(p, o.matrixWorld)),
        );
        im.computeBoundingSphere();
        im.userData.shared = true;
        im.receiveShadow = true;
        scene.add(im);
      }
    });
  }
}
