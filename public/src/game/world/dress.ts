import * as THREE from "three";
import { CRYSTAL_PROP, ROCK_PROP, TREE_PROP, type PropId } from "@/constants";
import { hasProp, placeProp } from "../props";
import { TAU } from "../util";
import { World } from "./World";

const TREE_H: Record<string, number> = {
  oak: 7.2,
  amber: 7.4,
  dead: 7.6,
  pine: 8.2,
  blossom: 7.2,
};

function ring(
  self: World,
  id: PropId,
  height: number,
  n: number,
  dist: [number, number],
  R: (a: number, b: number) => number,
  scale: [number, number] = [0.85, 1.2],
) {
  if (!hasProp(id)) return 0;
  let placed = 0;
  for (let i = 0; i < n; i++) {
    const an = R(0, TAU),
      d = R(dist[0], dist[1]),
      x = Math.sin(an) * d,
      z = Math.cos(an) * d,
      k = R(scale[0], scale[1]);
    if (
      placeProp(self.scene, id, height, x, self.height(x, z), z, R(0, TAU), k)
    )
      placed++;
  }
  return placed;
}

function at(
  self: World,
  id: PropId,
  height: number,
  an: number,
  d: number,
  k: number,
  yaw?: number,
) {
  if (!hasProp(id)) return null;
  const x = Math.sin(an) * d,
    z = Math.cos(an) * d;
  return placeProp(
    self.scene,
    id,
    height,
    x,
    self.height(x, z),
    z,
    yaw ?? an + Math.PI,
    k,
  );
}

/** Purple crystals and totems that mark the harder fight. */
export function dressAbyss(self: World, R: (a: number, b: number) => number) {
  ring(self, "abyss-crystal", 2.8, 7, [26.4, 30], R, [0.85, 1.25]);
  for (const an of [0.2, 2.4, 4.5]) at(self, "totem", 3.6, an, 26.2, 1.15);
}

/** Generated GLB dressing around the fight circle. Returns true when trees or rocks landed. */
export function dressArena(
  self: World,
  R: (a: number, b: number) => number,
  abyss: boolean,
) {
  const def = self.def,
    tree = TREE_PROP[def.tree] ?? "oak",
    rock = ROCK_PROP[def.id] ?? "boulder";
  const trees = ring(self, tree, TREE_H[def.tree] ?? 7.2, 18, [28.5, 40], R);
  ring(self, rock, 2.4, 14, [27, 36], R, [0.55, 1.35]);
  ring(self, rock, 8.5, 10, [42, 50], R, [0.85, 1.25]);

  if (def.floor === "tiles") {
    for (let i = 0; i < 12; i++) {
      const an = (i / 12) * TAU + 0.13;
      at(
        self,
        "column",
        i % 4 === 1 ? 2.6 : i % 4 === 3 ? 4.2 : 5.6,
        an,
        25.5,
        1,
      );
    }
    for (const an of [0.4, 2.2, 4.1]) at(self, "arch", 5.2, an, 27.4, 1);
  } else if (def.floor === "path") {
    for (const [id, an, h] of [
      ["tent", 2.7, 3.1],
      ["tent", 3.6, 2.8],
      ["cage", 3.15, 2.6],
      ["cage", 0.9, 2.4],
      ["crates", 2.2, 1.5],
      ["crates", 4.1, 1.4],
      ["crates", 5.4, 1.35],
      ["fence", 1.4, 1.5],
      ["fence", 5.9, 1.45],
    ] as const)
      at(self, id, h, an, 27 + R(0, 1.4), R(1.05, 1.3));
    if (def.id === "amber") {
      ring(self, "mushroom", 1.6, 8, [26.5, 32], R, [0.8, 1.3]);
      ring(self, "log", 0.9, 5, [26.8, 31], R, [0.9, 1.2]);
    }
    if (def.id === "valley") at(self, "totem", 3.4, 1.15, 26.8, 1.1);
  } else {
    for (const an of [0.5, 2.1, 3.8, 5.2])
      at(self, "fence", 1.4, an, 26.8, 1.05);
    ring(
      self,
      def.floor === "lava" ? "lava-rock" : "ice-boulder",
      1.8,
      8,
      [26.5, 31],
      R,
    );
  }

  for (let i = 0; i < 6; i++)
    at(self, "banner", 4.2, (i / 6) * TAU + 0.5, 26.6, 1.1);

  if (def.floor !== "tiles")
    for (const an of [0.4, 1.9, 2.95, 3.35, 4.7]) {
      const fire = at(self, "campfire", 0.7, an, 25.8, 1.15);
      if (fire)
        fire.getWorldPosition(
          self.fires[self.fires.push(new THREE.Vector3()) - 1],
        );
    }

  const crystal = CRYSTAL_PROP[def.floor];
  if (crystal) ring(self, crystal, 2.4, 9, [27, 33], R, [0.7, 1.5]);

  if (abyss) dressAbyss(self, R);
  return trees > 0;
}
