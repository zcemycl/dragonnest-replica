import * as THREE from "three";
import { ROCK_PROP, TREE_PROP } from "@/constants";
import type { ArenaDef } from "../types";
import { hasProp } from "../props";
import { TAU } from "../util";
import { World } from "./World";
import { rockGeometry, treeGeometry } from "./helpers-2";
import { fallbackProps } from "./build-scenery-fallback";

export function buildScenery(
  self: World,
  def: ArenaDef,
  R: (a: number, b: number) => number,
) {
  const lit = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    flatShading: true,
  });
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3(),
    s = new THREE.Vector3();
  const scatter = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    n: number,
    place: (
      i: number,
    ) => [number, number, number, number, number, number] | null,
    shadow = true,
  ) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const o = place(i);
      if (!o) continue;
      const [x, z, yaw, sx, sy, sink] = o;
      m4.compose(
        v.set(x, self.height(x, z) - sink, z),
        q.setFromEuler(e.set(0, yaw, 0)),
        s.set(sx, sy, sx),
      );
      im.setMatrixAt(k++, m4);
    }
    im.count = k;
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.frustumCulled = false;
    self.scene.add(im);
    return im;
  };

  // Cliff walls: two rings of big displaced boulders.
  const moss =
    def.floor === "path"
      ? def.ground[1]
      : def.floor === "ice"
        ? 0xeef4fa
        : undefined;
  for (let k = 0; k < 3; k++) {
    scatter(
      rockGeometry(k * 11 + 3, 5, def.rock[0], def.rock[1], moss),
      lit,
      12,
      (i) => {
        const an = ((i * 3 + k) / 36) * TAU + R(-0.05, 0.05),
          d = R(42, 50),
          w = R(6.5, 9.5);
        return [
          Math.sin(an) * d,
          Math.cos(an) * d,
          R(0, TAU),
          w,
          w * R(1, 2),
          3,
        ];
      },
      false,
    );
    if (!hasProp(ROCK_PROP[def.id] ?? "boulder"))
      scatter(
        rockGeometry(k * 7 + 50, 3, def.rock[0], def.rock[1], moss),
        lit,
        16,
        () => {
          const an = R(0, TAU),
            d = R(27, 36),
            w = R(0.5, 2.1);
          return [
            Math.sin(an) * d,
            Math.cos(an) * d,
            R(0, TAU),
            w,
            w * R(0.6, 1.1),
            w * 0.25,
          ];
        },
      );
    if (!hasProp(TREE_PROP[def.tree] ?? "oak"))
      scatter(
        treeGeometry(def.tree, k * 5 + 2),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
        12,
        () => {
          const an = R(0, TAU),
            d = R(28.5, 40),
            w = R(0.9, 1.55);
          return [
            Math.sin(an) * d,
            Math.cos(an) * d,
            R(0, TAU),
            w,
            w * R(0.9, 1.15),
            0.1,
          ];
        },
      );
  }
  fallbackProps(self, def, R, lit);
  if (def.grass) self.addGrass(def, R);
}
