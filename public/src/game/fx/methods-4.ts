import * as THREE from "three";
import type { Tint } from "../types";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import {
  runeMaterial,
  crackMaterial,
  warnMaterial,
  PLANE,
  LANE,
} from "./helpers-2";

export function ribbon(
  self: Fx,
  at: () => THREE.Vector3 | null,
  t: Tint,
  dur: number,
  phase = 0,
  keep = 0.4,
) {
  const MAX = 64,
    SUB = 4,
    n = (MAX - 1) * SUB + 1,
    geo = new THREE.BufferGeometry(),
    pos = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3),
    index: number[] = [];
  // two strips crossed, so that it shows from any side
  for (let i = 0; i < n - 1; i++)
    for (const o of [0, 2]) {
      const a = i * 4 + o;
      index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
  geo.setAttribute("position", pos);
  geo.setIndex(index);
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({
      color: t[1],
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    m = new THREE.Mesh(geo, mat),
    seen: { p: THREE.Vector3; t: number }[] = [],
    curve = new THREE.CatmullRomCurve3([], false, "centripetal"),
    p = new THREE.Vector3(),
    way = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    v = new THREE.Vector3();
  let age = 0;
  m.userData.noGhost = true;
  m.frustumCulled = false;
  self.add(
    m,
    dur + keep,
    (_k, dt) => {
      age += dt;
      const now = age < dur ? at() : null;
      if (now) seen.push({ p: now.clone(), t: age });
      while (seen.length > MAX || (seen.length && age - seen[0].t > keep))
        seen.shift();
      if (seen.length < 2) {
        geo.setDrawRange(0, 0);
        return;
      }
      curve.points = seen.map((q) => q.p);
      const count = (seen.length - 1) * SUB + 1;
      for (let i = 0; i < count; i++) {
        const k = i / (count - 1); // 0 the tail, 1 the foot
        curve.getPoint(k, p);
        curve.getTangent(k, way);
        a.set(way.z, 0, -way.x);
        if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
        a.normalize();
        b.crossVectors(way, a).normalize();
        const wave = Math.sin(age * 18 - k * 22 + phase) * 0.12 * (1 - k),
          w = 0.05 * Math.min(1, k * 2.5);
        p.addScaledVector(a, wave);
        [a, b].forEach((side, s) => {
          v.copy(p).addScaledVector(side, w);
          pos.setXYZ(i * 4 + s * 2, v.x, v.y, v.z);
          v.copy(p).addScaledVector(side, -w);
          pos.setXYZ(i * 4 + s * 2 + 1, v.x, v.y, v.z);
        });
      }
      pos.needsUpdate = true;
      geo.setDrawRange(0, (count - 1) * 12);
    },
    [mat, geo],
  );
}

export function decal(
  self: Fx,
  kind: "crack" | "rune",
  p: THREE.Vector3,
  r: number,
  color: number,
  life: number,
  spin = 0,
) {
  const c = new THREE.Color(color),
    t: Tint = [
      c.clone().lerp(new THREE.Color(0xffffff), 0.45).getHex(),
      color,
      c.clone().multiplyScalar(0.35).getHex(),
    ],
    a = rand(TAU);
  self.meshFx(
    PLANE,
    kind === "crack" ? crackMaterial(t) : runeMaterial(t),
    life,
    (k, m, u) => {
      m.position.set(p.x, kind === "crack" ? 0.05 : 0.06, p.z);
      m.rotation.y = a;
      m.scale.setScalar(r * 2.15);
      if (kind === "rune") {
        u.uSpin.value = spin;
        u.uA.value = 1 - smooth(0.72, 1, k);
      }
    },
    3,
  );
}

export function warn(self: Fx, p: THREE.Vector3, r: number, dur: number) {
  self.meshFx(
    PLANE,
    warnMaterial(false),
    dur,
    (_k, m) => {
      m.position.set(p.x, 0.09, p.z);
      m.scale.setScalar(r * 2);
    },
    3,
  );
}

export function warnLane(
  self: Fx,
  p: THREE.Vector3,
  yaw: number,
  w: number,
  len: number,
  dur: number,
) {
  self.meshFx(
    LANE,
    warnMaterial(true),
    dur,
    (_k, m) => {
      m.position.set(p.x, 0.09, p.z);
      m.rotation.y = yaw;
      m.scale.set(w, 1, len);
    },
    3,
  );
}
