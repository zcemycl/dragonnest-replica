import * as THREE from "three";
import { CRYSTAL_PROP } from "@/constants";
import type { ArenaDef } from "../types";
import { hasProp } from "../props";
import { TAU } from "../util";
import { World } from "./World";
import { propParts } from "./helpers-3";

/** Primitive camp dressing when the generated GLBs have not loaded. */
export function fallbackProps(
  self: World,
  def: ArenaDef,
  R: (a: number, b: number) => number,
  lit: THREE.Material,
) {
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
  const dressed = hasProp("tent") || hasProp("column") || hasProp("banner");
  if (!dressed && def.floor === "tiles")
    for (let i = 0; i < 12; i++) {
      const c = prop("column", (i / 12) * TAU + 0.13, 25.5, 1);
      if (i % 4 === 1) c.scale.y = 0.45;
      if (i % 4 === 3) c.scale.y = 0.75;
    }
  else if (!dressed) {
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
  if (!hasProp("banner"))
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
  if (
    !hasProp(CRYSTAL_PROP[def.floor] ?? "crystal-purple") &&
    (def.floor === "lava" || def.floor === "ice" || def.floor === "tiles")
  ) {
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
}
