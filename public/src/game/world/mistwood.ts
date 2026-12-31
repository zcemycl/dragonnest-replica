import * as THREE from "three";
import type { PropId } from "@/constants";
import { cloneProp } from "../props";
import { TAU } from "../util";
import { World } from "./World";
import { cover, type Cover } from "./cover";
import { fogBanks } from "./fog-banks";
import { TRAIL, ZONES, outOfTrail } from "./level";
import { SOLIDS } from "./solids";

type Rand = (a: number, b: number) => number;

/** Trees are drawn in stretches of the trail this long, so what the fog hides costs nothing. */
const STRETCH = 30;
/** Stretches farther than this from the view are not drawn. */
const SIGHT = 75;

/** [prop, height m, how many, nearest and farthest metres off the walkable ground] */
const WOOD: [PropId, number, number, number, number][] = [
  ["mist-pine", 12, 330, 2.5, 12],
  ["mist-snag", 9, 70, 2.5, 9],
  ["mist-oak", 10, 60, 5, 16],
  ["mist-pine", 17, 420, 10, 30],
  ["mist-oak", 14, 50, 14, 30],
  ["village-ferns", 1.1, 520, -0.5, 4],
  ["village-rocks", 1.2, 110, 0.5, 6],
  ["mist-log", 1.8, 34, 0.8, 5],
  ["mist-glowcaps", 1.1, 110, -0.2, 4],
];

/** Lets the glowing parts of a model's own painting shine. */
function glow(id: PropId, tint: number, power: number) {
  cloneProp(id, 1)?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    m.emissive.set(tint);
    m.emissiveMap = m.map;
    m.emissiveIntensity = power;
    m.needsUpdate = true;
  });
}

/** One prop stood on the ground. */
function put(
  self: World,
  id: PropId,
  height: number,
  x: number,
  z: number,
  yaw: number,
) {
  const o = cloneProp(id, height);
  if (!o) return null;
  o.position.set(x, self.height(x, z) - 0.2, z);
  o.rotation.y = yaw;
  self.scene.add(o);
  return o;
}

/** The forest: scattered off the trail, one draw call for each kind in each stretch. */
function plant(self: World, R: Rand) {
  const stretches = new Map<number, THREE.Group>(),
    up = new THREE.Vector3(0, 1, 0);
  for (const [id, tall, count, from, to] of WOOD) {
    const src = cloneProp(id, tall);
    if (!src) continue;
    src.updateMatrixWorld(true);
    const places = new Map<number, THREE.Matrix4[]>();
    // tried until enough stand in the band, with a limit in case it is too thin
    for (let i = 0, n = 0; n < count && i < count * 40; i++) {
      const x = R(-48, 50),
        z = R(-30, 285),
        out = outOfTrail(x, z);
      if (out < from || out > to) continue;
      n++;
      const k = R(0.75, 1.3),
        at = Math.floor(z / STRETCH);
      if (!places.has(at)) places.set(at, []);
      places
        .get(at)!
        .push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, self.height(x, z) - 0.15, z),
            new THREE.Quaternion().setFromAxisAngle(up, R(0, TAU)),
            new THREE.Vector3(k, k, k),
          ),
        );
    }
    for (const [at, list] of places) {
      if (!stretches.has(at)) stretches.set(at, new THREE.Group());
      src.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, list.length),
          m = new THREE.Matrix4();
        list.forEach((p, i) =>
          im.setMatrixAt(i, m.multiplyMatrices(p, o.matrixWorld)),
        );
        im.computeBoundingSphere();
        im.userData.shared = true;
        im.receiveShadow = true;
        stretches.get(at)!.add(im);
      });
    }
  }
  for (const g of stretches.values()) self.scene.add(g);
  self.follow.push((focus) => {
    for (const [at, g] of stretches)
      g.visible =
        self.mapView || Math.abs((at + 0.5) * STRETCH - focus.z) < SIGHT;
  });
}

/** Turns a thing over the trail see-through while you pass under it, so it does not fill the view. */
function seeThrough(self: World, o: THREE.Object3D, x: number, z: number) {
  const own: THREE.Material[] = [];
  o.traverse((n) => {
    if (!(n instanceof THREE.Mesh)) return;
    n.material = n.material.clone();
    n.userData.shared = false;
    own.push(n.material);
  });
  self.follow.push((focus) => {
    const close = self.mapView || Math.hypot(focus.x - x, focus.z - z) < 13;
    for (const m of own) {
      if (m.transparent !== close) m.needsUpdate = true;
      m.transparent = close;
      m.depthWrite = !close;
      m.opacity = close ? 0.18 : 1;
    }
  });
}

/** Great root arches over the trail, where it leaves one clearing for the next. */
function arches(self: World) {
  // the bends of the trail, half way between clearings
  for (const i of [1, 3, 5, 7, 9]) {
    const [x, z] = TRAIL[i],
      [nx, nz] = TRAIL[i + 1],
      [px, pz] = TRAIL[i - 1],
      yaw = Math.atan2(nx - px, nz - pz),
      o = put(self, "mist-roots", 11, x, z, 0);
    if (!o) return;
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()),
      along = size.x >= size.z,
      // its legs stand near the ends of the longer side
      leg = Math.max(size.x, size.z) * 0.38;
    o.rotation.y = yaw + (along ? 0 : Math.PI / 2);
    seeThrough(self, o, x, z);
    for (const s of [-1, 1])
      SOLIDS.push({
        x: x + Math.cos(yaw) * s * leg,
        z: z - Math.sin(yaw) * s * leg,
        r: 1,
        top: 5,
      });
  }
}

/** Trunks and old stones in each clearing, to put between yourself and a monster. */
function clearings(self: World, R: Rand) {
  const inside: Cover[] = [];
  ZONES.forEach((c, i) => {
    const at = (an: number, d: number) => ({
      x: c.x + Math.sin(an) * d,
      z: c.z + Math.cos(an) * d,
    });
    const boss = i === ZONES.length - 1;
    // a ring of standing stones, open where the trail runs through
    for (let k = 0; k < (boss ? 16 : 7); k++) {
      const an = ((k + 0.5) / (boss ? 16 : 7)) * TAU;
      if (Math.abs(Math.cos(an)) > 0.85) continue;
      const p = at(an, c.r + 0.8);
      put(self, "mist-stone", R(2, boss ? 4.5 : 3), p.x, p.z, an + Math.PI);
    }
    for (const [an, share, id, height, trunk] of [
      [R(0.7, 1.4), 0.6, "mist-oak", 9, 1.2],
      [R(-2.2, -1.5), 0.55, "mist-snag", 7.5, 0.8],
      [R(-0.9, -0.5), 0.65, "mist-stone", 3, 0],
    ] as const) {
      const p = at(an, c.r * (boss ? 0.75 : share));
      inside.push([id, height, p.x, p.z, R(0, TAU), trunk]);
    }
  });
  cover(self, inside);
}

/** A foggy forest along a trail: clearings to fight in, and the Warden's shrine at its end. */
export function dressMist(self: World, R: Rand) {
  glow("mist-glowcaps", 0x5affe6, 1.1);
  glow("mist-stone", 0x4fe8d0, 0.55);
  glow("mist-shrine", 0x9affb8, 0.35);
  plant(self, R);
  arches(self);
  clearings(self, R);
  const end = ZONES[ZONES.length - 1];
  put(self, "mist-shrine", 9, end.x, end.z + end.r + 2.5, Math.PI);

  // big mushrooms light the way; only the few nearest carry a real light
  const lamps = TRAIL.slice(1).map(([x, z], i) => {
    const s = i % 2 ? 5.6 : -5.6;
    put(self, "mist-glowcaps", 2.6, x + s, z - 5, R(0, TAU));
    return new THREE.Vector3(x + s * 0.85, 2, z - 5);
  });
  const lights = Array.from({ length: 4 }, () => {
    const l = new THREE.PointLight(0x4fffd8, 18, 12, 1.8);
    self.scene.add(l);
    return l;
  });
  self.follow.push((focus) => {
    lamps.sort((a, b) => Math.abs(a.z - focus.z) - Math.abs(b.z - focus.z));
    lights.forEach((l, i) => l.position.copy(lamps[i]));
  });
  fogBanks(self);
}
