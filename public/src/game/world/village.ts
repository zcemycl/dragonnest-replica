import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "../props";
import { TAU } from "../util";
import { World } from "./World";
import { plaza } from "./village-ground";
import { cellMeshes } from "./chunks";
import { forest, type Band } from "./forest";

type Rand = (a: number, b: number) => number;

/** [prop, height m, angle from +z, radius of its near side, extra yaw] */
type Spot = [PropId, number, number, number, number?];

/** The houses round the square, clockwise from straight ahead. */
const HOUSES: Spot[] = [
  ["village-chapel", 11, 0.04, 31],
  ["village-cottage", 7.2, 0.56, 29.5],
  ["village-ruin", 5.6, 1.08, 29],
  ["village-windmill", 14, 1.55, 36],
  ["village-cottage", 6.6, 2.05, 30, 0.3],
  ["village-ruin", 6.2, 2.62, 30.5, -0.4],
  ["village-cottage", 7.6, -2.55, 30],
  ["village-ruin", 5.2, -1.95, 29.5, 0.5],
  ["village-windmill", 13, -1.38, 38, -0.3],
  ["village-cottage", 6.8, -0.98, 29, -0.3],
  ["village-ruin", 6, -0.5, 30, 0.2],
  // a second row, so there is a village behind the village
  ["village-cottage", 7, 0.3, 42, 0.8],
  ["village-ruin", 6, 0.85, 43],
  ["village-cottage", 6.5, -0.25, 43, -0.6],
  ["village-ruin", 5.5, 2.35, 42, 1],
  ["village-cottage", 7.4, -2.2, 43, -0.8],
  ["village-chapel", 9, -2.9, 46],
];

/** What was left lying at the edge of the square. */
const STREET: Spot[] = [
  ["village-gate", 6.4, Math.PI, 26],
  ["village-well", 3.3, -0.27, 26],
  ["village-cart", 2.1, 0.3, 26, 0.9],
  ["village-stall", 3.6, 0.82, 26.2],
  ["village-stall", 3.4, -1.2, 26.2, -0.2],
  ["village-graves", 1.8, 0.17, 27],
  ["village-graves", 1.5, -0.12, 30, 0.6],
  ["village-scarecrow", 2.8, -0.74, 26.3],
  ["village-scarecrow", 2.6, 2.4, 27],
  ["village-barrels", 1.7, 0.55, 26],
  ["village-barrels", 1.5, 1.42, 26.4, 2],
  ["village-barrels", 1.6, -1.62, 26, 4],
  ["village-barrels", 1.4, 2.85, 26.5, 1],
  ["village-cart", 1.9, -2.25, 26.5, -1.3],
  ["village-well", 3, 1.9, 27],
];

/** The forest that has grown up to the village, thick enough to hide the horizon. */
const FOREST: Band[] = [
  ["village-snag", 9.5, 14, 34, 46],
  ["village-tree", 9.5, 22, 36, 48],
  ["village-pine", 12, 110, 38, 52],
  ["village-grove", 11, 90, 47, 62],
  ["village-pine", 15, 130, 56, 72],
  ["village-grove", 14, 80, 68, 84],
];

/** Stands one prop facing the square, its near side at `edge` metres from the middle. */
function stand(
  self: World,
  [id, height, angle, edge, turn = 0]: Spot,
  sink = 0.05,
) {
  const o = cloneProp(id, height);
  if (!o) return;
  const box = new THREE.Box3().setFromObject(o),
    size = box.getSize(new THREE.Vector3()),
    d = edge + size.z / 2,
    x = Math.sin(angle) * d,
    z = Math.cos(angle) * d;
  o.position.set(x, self.height(x, z) - sink, z);
  o.rotation.y = angle + Math.PI + turn;
  self.scene.add(o);
  // whatever the camera can end up in or behind is hidden while it is in the way
  if (height > 1.4)
    self.occluders.push({ o, x, z, r: Math.max(size.x, size.z) * 0.5, box });
}

/** Ferns and rocks are drawn in cells this wide. */
const CELL = 24;

/** Many of one small or far-off thing in a band, one draw call to each cell of the ground. */
function strew(
  self: World,
  id: PropId,
  height: number,
  n: number,
  [from, to]: [number, number],
  R: Rand,
) {
  const src = cloneProp(id, height);
  if (!src) return;
  src.updateMatrixWorld(true);
  const places = Array.from({ length: n }, (_, i) => {
    // evenly round the circle, jittered, so no side is left bare
    const an = ((i + R(0.1, 0.9)) / n) * TAU,
      d = R(from, to),
      k = R(0.75, 1.25),
      x = Math.sin(an) * d,
      z = Math.cos(an) * d;
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, self.height(x, z) - 0.08, z),
      new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        R(0, TAU),
      ),
      new THREE.Vector3(k, k, k),
    );
  });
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
      im.castShadow = to < 30;
      self.scene.add(im);
    }
  });
}

/** The broken wall that rings the square, with gaps where the lanes leave it. */
function wall(self: World, R: Rand) {
  const probe = cloneProp("village-wall", 1.25);
  if (!probe) return;
  const size = new THREE.Box3()
      .setFromObject(probe)
      .getSize(new THREE.Vector3()),
    lengthwise = size.z > size.x,
    step = Math.max(size.x, size.z) / 25.6;
  for (let an = -Math.PI; an < Math.PI - step; an += step * 1.04) {
    const lane = Math.abs(Math.sin(an * 2)) < 0.14;
    if (lane || R(0, 1) < 0.3) continue;
    const o = cloneProp("village-wall", 1.25 * R(0.75, 1.1))!,
      x = Math.sin(an) * 25.6,
      z = Math.cos(an) * 25.6;
    o.position.set(x, self.height(x, z) - 0.1, z);
    o.rotation.y = an + (lengthwise ? Math.PI / 2 : 0) + R(-0.07, 0.07);
    self.scene.add(o);
  }
}

/** An abandoned village round the fight circle. */
export function dressVillage(self: World, R: Rand) {
  plaza(self.scene);
  for (const s of HOUSES) stand(self, s, 0.15);
  for (const s of STREET) stand(self, s);
  wall(self, R);
  for (let i = 0; i < 8; i++)
    stand(self, ["village-lamp", 3.3, (i / 8) * TAU + 0.39, 25.9]);
  strew(self, "village-ferns", 0.9, 70, [26, 34], R);
  strew(self, "village-rocks", 1.3, 26, [27, 40], R);
  forest(
    self.scene,
    (x, z) => self.height(x, z),
    FOREST,
    R,
    // the woods close in round the houses but never grow through one
    (x, z) =>
      self.occluders.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + 1.5),
  );
}
