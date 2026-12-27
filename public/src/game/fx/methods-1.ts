import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry, type GeoName } from "../vfx";
import { TAU, rand } from "../util";
import type { Fx } from "./Fx";
import { U, slashMaterial } from "./helpers-1";
import { Live, SlashOpts } from "./helpers-2";

export function solid(_self: Fx, color: THREE.ColorRepresentation) {
  const m = new THREE.MeshStandardMaterial({
    color,
    vertexColors: true,
    roughness: 0.95,
    flatShading: true,
  });
  // Stone between the camera and the hero thins out to a screen-door pattern.
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
      { float near=smoothstep(1.4,4.6,vViewPosition.z), d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(near<d) discard; }`,
    );
  };
  m.customProgramCacheKey = () => "fx-stone";
  return m;
}

export function add(
  self: Fx,
  obj: THREE.Object3D,
  life: number,
  tick: Live["tick"],
  mats: Live["mats"] = [],
) {
  self.root.add(obj);
  const l: Live = { obj, t: 0, life, tick, mats };
  self.live.push(l);
  tick(0, 0);
  return l;
}

export function meshFx(
  self: Fx,
  geo: THREE.BufferGeometry,
  mat: THREE.ShaderMaterial,
  life: number,
  tick: (k: number, m: THREE.Mesh, u: U, dt: number) => void,
  order = 4,
) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = order;
  self.add(
    m,
    life,
    (k, dt) => {
      mat.uniforms.uT.value = k;
      mat.uniforms.uTime.value += dt;
      tick(k, m, mat.uniforms, dt);
    },
    [mat],
  );
  return m;
}

export function scatter(
  self: Fx,
  names: GeoName[],
  n: number,
  mat: THREE.Material,
  shadow = true,
) {
  const g = new THREE.Group(),
    per = Math.ceil(n / names.length);
  const sets = names.map((name) => {
    const m = new THREE.InstancedMesh(vfxGeometry(name), mat, per);
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.count = 0;
    g.add(m);
    return m;
  });
  const set = (i: number, place: (o: THREE.Object3D) => void) => {
    const m = sets[i % sets.length],
      j = Math.floor(i / sets.length);
    self.d.rotation.set(0, 0, 0);
    place(self.d);
    self.d.updateMatrix();
    m.setMatrixAt(j, self.d.matrix);
    m.count = Math.max(m.count, j + 1);
    m.instanceMatrix.needsUpdate = true;
  };
  return { g, set };
}

export function update(self: Fx, dt: number) {
  for (let i = self.live.length - 1; i >= 0; i--) {
    const l = self.live[i];
    l.t += dt;
    l.tick(Math.min(1, l.t / l.life), dt);
    if (l.t >= l.life) {
      self.drop(l);
      self.live.splice(i, 1);
    }
  }
  for (const s of self.lights) {
    s.t += dt;
    s.l.intensity = s.power * Math.max(0, 1 - s.t / s.life) ** 2;
  }
  self.dust.update(dt);
  self.fire.update(dt);
  self.glow.update(dt);
}

export function drop(self: Fx, l: Live) {
  self.root.remove(l.obj);
  l.mats.forEach((m) => m.dispose());
  l.obj.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}

export function clear(self: Fx, keep?: Live) {
  const kept = self.live.filter((l) => l === keep);
  for (const l of self.live) if (l !== keep) self.drop(l);
  self.live.length = 0;
  self.live.push(...kept);
  self.dust.clear();
  self.fire.clear();
  self.glow.clear();
  for (const s of self.lights) s.power = 0;
}

export function light(
  self: Fx,
  p: THREE.Vector3,
  color: number,
  power = 60,
  life = 0.35,
) {
  const s = self.lights.reduce((a, b) =>
    a.l.intensity <= b.l.intensity ? a : b,
  );
  s.l.position.copy(p).y += 1.4;
  s.l.color.set(color);
  s.t = 0;
  s.life = life;
  s.power = power;
}

export function slash(
  self: Fx,
  p: THREE.Vector3,
  yaw: number,
  t: Tint,
  o: SlashOpts = {},
) {
  const r = o.r ?? 3,
    pos = p.clone();
  pos.y += o.y ?? 0.95;
  const turn = rand(TAU);
  self.meshFx(
    vfxGeometry(o.whirl ? "whirl" : r > 3.3 ? "slash_heavy" : "slash"),
    slashMaterial(t),
    (o.dur ?? 0.3) * 1.35,
    (k, m) => {
      m.position.copy(pos);
      m.rotation.set(o.pitch ?? 0, yaw, o.tilt ?? 0, "YXZ");
      if (o.whirl) m.rotateY(turn + k * 2.4);
      const s = r * (0.84 + 0.2 * (1 - (1 - k) ** 2));
      m.scale.set(o.flip ? -s : s, s, s);
    },
    5,
  );
}
