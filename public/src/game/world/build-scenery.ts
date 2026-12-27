import * as THREE from "three";
import type { ArenaDef } from "../types";
import { TAU } from "../util";
import { World } from "./World";
import { rockGeometry, treeGeometry } from "./helpers-2";
import { propParts } from "./helpers-3";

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
  const prop = (
    kind: keyof typeof propParts,
    an: number,
    d: number,
    k = 1,
    mat: THREE.Material = lit,
  ) => {
    const o = new THREE.Mesh(propParts[kind](), mat);
    o.position.set(Math.sin(an) * d, 0, Math.cos(an) * d);
    o.position.y = self.height(o.position.x, o.position.z);
    o.rotation.y = an + Math.PI + R(-0.4, 0.4);
    o.scale.setScalar(k);
    o.castShadow = o.receiveShadow = true;
    self.scene.add(o);
    return o;
  };
  if (def.floor === "tiles")
    for (let i = 0; i < 12; i++) {
      const c = prop("column", (i / 12) * TAU + 0.13, 25.5, 1);
      if (i % 4 === 1) {
        c.scale.y = 0.45;
      }
      if (i % 4 === 3) c.scale.y = 0.75;
    }
  else {
    for (const [k, an] of [
      ["tent", 2.7],
      ["tent", 3.6],
      ["cage", 3.15],
      ["cage", 0.9],
      ["crates", 2.2],
      ["crates", 4.1],
      ["crates", 5.4],
    ] as const)
      prop(k, an, 27 + R(0, 1.6), R(1.15, 1.5));
    for (const an of [0.4, 1.9, 2.95, 3.35, 4.7])
      prop("fire", an, 25.8, 1.1).getWorldPosition(
        self.fires[self.fires.push(new THREE.Vector3()) - 1],
      );
  }
  for (let i = 0; i < 6; i++)
    prop(
      "banner",
      (i / 6) * TAU + 0.5,
      26.6,
      1.15,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: new THREE.Color(def.foe.cloth).lerp(
          new THREE.Color(0xffffff),
          0.25,
        ),
        roughness: 0.9,
      }),
    );
  if (def.floor === "lava" || def.floor === "ice" || def.floor === "tiles") {
    const tone =
      def.floor === "lava"
        ? 0xff5a1a
        : def.floor === "ice"
          ? 0x5cc0ff
          : 0xa05cff;
    const cm = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: tone,
      emissive: tone,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      flatShading: true,
    });
    for (let i = 0; i < 11; i++)
      prop(
        "crystal",
        (i / 11) * TAU + R(-0.2, 0.2),
        R(27, 33),
        R(0.7, 1.7),
        cm,
      );
  }
  if (def.grass) self.addGrass(def, R);
}
