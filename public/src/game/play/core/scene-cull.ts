import * as THREE from "three";
import { SCENE } from "@/constants";
import { hud } from "../../store";
import { wrapAngle } from "../../util";
import type { GameHost } from "../host";

/** What your camera takes in, on the ground: its place, half the screen's width in radians, and how far. */
export function viewWedge(self: GameHost) {
  const third = hud.get().sceneThird,
    fov = third ? SCENE.backFov : SCENE.fov,
    half = Math.atan(
      Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (self.w / self.h),
    );
  return {
    eye: third ? self.camPos : self.heroPos,
    half,
    // past the fog's end there is nothing to see
    far: self.world!.def.fog[2],
    yaw: self.camYaw,
  };
}

type Wedge = ReturnType<typeof viewWedge>;
type Spot = [x: number, z: number, r: number];

/**
 * Whether any of a round thing falls in the wedge. It runs for thousands of things in a pass, so the
 * wedge is worked out once by the caller and nothing is made here.
 */
export function seen(w: Wedge, x: number, z: number, r: number) {
  const dx = x - w.eye.x,
    dz = z - w.eye.z,
    d = Math.hypot(dx, dz);
  if (d - r > w.far) return false;
  // what is at your feet stays, whichever way you face
  if (d <= r + SCENE.keep) return true;
  return (
    Math.abs(wrapAngle(Math.atan2(dx, dz) - w.yaw)) <=
    w.half + Math.asin(Math.min(1, r / d))
  );
}

/** A batch of one model: the instances in view are moved to the front, and only those are drawn. */
function batch(im: THREE.InstancedMesh) {
  const matrices = im.instanceMatrix.array as Float32Array,
    all = matrices.slice(),
    count = im.count;
  if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
  const radius = im.geometry.boundingSphere!.radius,
    m = new THREE.Matrix4();
  // where each one stands never changes, so it is read once
  const spots = Array.from({ length: count }, (_, i): Spot => {
    m.fromArray(all, i * 16);
    const e = m.elements;
    return [e[12], e[14], radius * m.getMaxScaleOnAxis()];
  });
  // a circle round the whole cell
  const { center, radius: across } = new THREE.Box3()
    .setFromPoints(spots.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    .getBoundingSphere(new THREE.Sphere());
  const round = across + Math.max(0, ...spots.map((s) => s[2]));
  const write = (w: Wedge | null) => {
    let n = 0;
    const out = w && !seen(w, center.x, center.z, round);
    for (let i = 0; !out && i < count; i++) {
      const s = spots[i];
      if (w && !seen(w, s[0], s[1], s[2])) continue;
      for (let j = 0; j < 16; j++) matrices[n * 16 + j] = all[i * 16 + j];
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    return n;
  };
  return { count, spots, cull: write, restore: () => write(null) };
}

/** A single prop, kept or removed whole. */
function single(o: THREE.Object3D) {
  const ball = new THREE.Box3()
      .setFromObject(o)
      .getBoundingSphere(new THREE.Sphere()),
    was = o.visible;
  const spot: Spot = [ball.center.x, ball.center.z, ball.radius];
  return {
    spot,
    cull: (w: Wedge) => (o.visible = seen(w, ...spot)),
    restore: () => (o.visible = was),
  };
}

/**
 * For the X-ray view: from now on `self.cull` removes the monsters, props, trees and grass your
 * character cannot see, and puts them back when it can. The ground and sky stay.
 */
export function toggleSceneCull(self: GameHost) {
  if (self.scene && hud.get().phase === "play")
    hud.set({ sceneCull: !hud.get().sceneCull });
}

export function openCull(self: GameHost) {
  const batches: ReturnType<typeof batch>[] = [],
    singles: ReturnType<typeof single>[] = [],
    skip = new Set<THREE.Object3D>([
      self.hero!.root,
      self.fx.root,
      self.debugTools.xray.root,
      ...self.foes.map((f) => f.rig.root),
    ]);
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    if (o instanceof THREE.InstancedMesh) batches.push(batch(o));
    else if (o.userData.shared) singles.push(single(o));
    else o.children.forEach(walk);
  };
  walk(self.world!.scene);
  self.landmarks = [
    ...singles.map((s) => s.spot),
    ...batches.flatMap((b) => b.spots),
  ].filter(([, , r]) => r > 2);
  let last = "",
    drawn = 0;
  const all = () => {
    for (const f of self.foes) f.rig.root.visible = true;
    for (const b of batches) b.restore();
    for (const s of singles) s.restore();
  };
  self.cull = () => {
    const total = singles.length + batches.reduce((n, b) => n + b.count, 0);
    // switched off: everything is drawn, to compare
    if (!hud.get().sceneCull) {
      if (last !== "all") all();
      last = "all";
      self.shown = { monsters: self.foes.length, scenery: total, total };
      return;
    }
    const wedge = viewWedge(self);
    for (const f of self.foes)
      f.rig.root.visible = seen(wedge, f.pos.x, f.pos.z, f.radius);
    let props = 0;
    for (const s of singles) if (s.cull(wedge)) props++;
    // the batches run to thousands: only rewritten once you have moved or turned
    const { eye, far, half } = wedge,
      key = [eye.x * 2, eye.z * 2, self.camYaw * 20, half * 20, far]
        .map(Math.round)
        .join();
    if (key !== last) {
      last = key;
      drawn = batches.reduce((n, b) => n + b.cull(wedge), 0);
    }
    self.shown = {
      monsters: self.foes.filter((f) => f.rig.root.visible).length,
      scenery: props + drawn,
      total,
    };
  };
  self.unfade.push(() => {
    self.cull = null;
    all();
  });
}
