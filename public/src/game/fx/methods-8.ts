import * as THREE from "three";
import type { Tint } from "../types";
import { Shape } from "../particles";
import { TAU, rand, smooth } from "../util";
import type { Fx } from "./Fx";
import { crossGeometry } from "./helpers-3";

export function cross(
  self: Fx,
  p: THREE.Vector3,
  yaw: number,
  t: Tint,
  life = 2.2,
  tilt = (20 * Math.PI) / 180,
) {
  const mats = {
    white: new THREE.MeshStandardMaterial({
      color: 0xf6f3ec,
      emissive: new THREE.Color(0xfff6e0),
      emissiveIntensity: 0.25,
      metalness: 0.2,
      roughness: 0.35,
      transparent: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xe2b452,
      emissive: new THREE.Color(t[1]),
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.28,
      transparent: true,
    }),
    blue: new THREE.MeshStandardMaterial({
      color: 0x4a8cff,
      emissive: new THREE.Color(0x3a7cff),
      emissiveIntensity: 1.6,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
    }),
    red: new THREE.MeshStandardMaterial({
      color: 0xff3a3a,
      emissive: new THREE.Color(0xff2020),
      emissiveIntensity: 1.4,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
    }),
  };
  const g = new THREE.Group(),
    all = Object.values(mats);
  for (const part of crossGeometry()) {
    const m = new THREE.Mesh(part.g, mats[part.mat]);
    m.position.set(...part.at);
    m.castShadow = true;
    g.add(m);
  }
  g.rotation.set(0, yaw, tilt * (Math.random() < 0.5 ? -1 : 1), "YXZ"); // leans left or right in its own plane
  const along = new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion);
  const fall = 0.08 / life,
    mid = 3.1; // the crossing sits 3.1 m along the slant from the point of impact: the lower point is buried 1 m deep
  self.add(
    g,
    life,
    (k) => {
      const f = Math.min(1, k / fall),
        out = smooth(1 - 0.55 / life, 1, k),
        flare = 1 - smooth(0.08, 0.48, k * life); // seconds: lands at 0.08, flare gone by 0.48, sinks over the last 0.55
      g.position
        .set(p.x, 0, p.z)
        .addScaledVector(along, mid + 16 * (1 - f * f) - 3 * out);
      for (const m of all) m.opacity = 1 - out;
      mats.white.emissiveIntensity = 0.25 + 3 * flare;
      mats.gold.emissiveIntensity = 0.35 + 2.5 * flare; // flares as it lands
    },
    all,
  );
}

export function flash(self: Fx, p: THREE.Vector3, t: Tint, size: number) {
  self.glow.emit({
    x: p.x,
    y: p.y,
    z: p.z,
    life: 0.2,
    size: size * 0.9,
    sizeEnd: size * 1.3,
    color: self.c.set(t[1]),
    gain: 0.7,
    alpha: 0.5,
    shape: Shape.Glow,
  });
  self.glow.emit({
    x: p.x,
    y: p.y,
    z: p.z,
    life: 0.24,
    size: size * 1.7,
    sizeEnd: size * 0.6,
    color: self.c.set(t[1]),
    gain: 1.2,
    shape: Shape.Star,
    rot: rand(-0.4, 0.4),
  });
}

export function hit(self: Fx, p: THREE.Vector3, t: Tint, size = 1) {
  self.glow.emit({
    x: p.x,
    y: p.y,
    z: p.z,
    life: 0.15,
    size: 0.9 * size,
    sizeEnd: 1.8 * size,
    color: self.c.set(t[1]),
    gain: 1.1,
    shape: Shape.Burst,
  });
  self.glow.emit({
    x: p.x,
    y: p.y,
    z: p.z,
    life: 0.2,
    size: 3.4 * size,
    sizeEnd: 2.2 * size,
    color: self.c.set(t[1]),
    gain: 1.35,
    shape: Shape.Cut,
    rot: rand(TAU),
  });
  self.sparks(p, t, Math.round(7 * size), 10 * size);
}

export function blast(
  self: Fx,
  p: THREE.Vector3,
  r: number,
  t: Tint,
  life = 0.85,
) {
  const c = self.c.set(t[1]);
  self.fire.emit({
    x: p.x,
    y: p.y + r * 0.18,
    z: p.z,
    vy: r * 0.5,
    life,
    size: r * 3.0,
    sizeEnd: r * 3.7,
    color: c,
    gain: 1.25,
    drag: 1.5,
    rot: rand(-0.35, 0.35),
    shape: Shape.Fire,
  });
  for (let i = 0, n = r > 2.2 ? 4 : 2; i < n; i++) {
    const a = (i / n) * TAU + rand(1),
      d = r * rand(0.5, 0.75),
      s = r * rand(1.0, 1.7);
    self.fire.emit({
      x: p.x + Math.sin(a) * d,
      y: p.y + rand(0.1) * r,
      z: p.z + Math.cos(a) * d,
      vx: Math.sin(a) * r,
      vy: r * rand(0.3, 0.9),
      vz: Math.cos(a) * r,
      life: life * rand(0.6, 0.95),
      size: s,
      sizeEnd: s * 1.4,
      color: c,
      gain: 1.1,
      drag: 2.5,
      rot: rand(-0.8, 0.8),
      shape: Shape.Fire,
    });
  }
}
