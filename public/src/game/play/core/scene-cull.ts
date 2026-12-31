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
  };
}

/** Whether any of a round thing falls in the wedge. */
export function seen(self: GameHost, x: number, z: number, r: number) {
  const { eye, half, far } = viewWedge(self),
    dx = x - eye.x,
    dz = z - eye.z,
    d = Math.hypot(dx, dz);
  if (d - r > far) return false;
  // what is at your feet stays, whichever way you face
  if (d <= r + SCENE.keep) return true;
  return (
    Math.abs(wrapAngle(Math.atan2(dx, dz) - self.camYaw)) <=
    half + Math.asin(Math.min(1, r / d))
  );
}

/** A batch of one model: the instances in view are moved to the front, and only those are drawn. */
function batch(self: GameHost, im: THREE.InstancedMesh) {
  const all = (im.instanceMatrix.array as Float32Array).slice(),
    count = im.count;
  if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
  const radius = im.geometry.boundingSphere!.radius,
    m = new THREE.Matrix4();
  const write = (every: boolean) => {
    let n = 0;
    for (let i = 0; i < count; i++) {
      m.fromArray(all, i * 16);
      const e = m.elements;
      if (every || seen(self, e[12], e[14], radius * m.getMaxScaleOnAxis()))
        im.setMatrixAt(n++, m);
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    return n;
  };
  const spots = Array.from({ length: count }, (_, i) => {
    m.fromArray(all, i * 16);
    const e = m.elements;
    return [e[12], e[14], radius * m.getMaxScaleOnAxis()] as [
      number,
      number,
      number,
    ];
  });
  return {
    count,
    spots,
    cull: () => write(false),
    restore: () => write(true),
  };
}

/** A single prop, kept or removed whole. */
function single(self: GameHost, o: THREE.Object3D) {
  const ball = new THREE.Box3()
      .setFromObject(o)
      .getBoundingSphere(new THREE.Sphere()),
    was = o.visible;
  return {
    spot: [ball.center.x, ball.center.z, ball.radius] as [
      number,
      number,
      number,
    ],
    cull: () =>
      (o.visible = seen(self, ball.center.x, ball.center.z, ball.radius)),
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
    if (o instanceof THREE.InstancedMesh) batches.push(batch(self, o));
    else if (o.userData.shared) singles.push(single(self, o));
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
    for (const f of self.foes)
      f.rig.root.visible = seen(self, f.pos.x, f.pos.z, f.radius);
    let props = 0;
    for (const s of singles) if (s.cull()) props++;
    // the batches run to thousands: only rewritten once you have moved or turned
    const { eye, far, half } = viewWedge(self),
      key = [eye.x * 2, eye.z * 2, self.camYaw * 20, half * 20, far]
        .map(Math.round)
        .join();
    if (key !== last) {
      last = key;
      drawn = batches.reduce((n, b) => n + b.cull(), 0);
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
