import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { ArmsLayer } from "../arms-layer";
import {
  CLIP,
  HEIGHT,
  IDLES,
  LOOPS,
  STRIDE,
  SkinModel,
  SkinProfile,
} from "./helpers";
import { SkinDriver } from "./SkinDriver";

export function buildSkin(
  self: SkinDriver,
  model: SkinModel,
  body: THREE.Object3D,
  material: (src: THREE.Material) => THREE.Material,
  profile?: SkinProfile,
) {
  const o = (self.object = clone(model.scene));
  o.traverse((n) => {
    if (!(n instanceof THREE.Mesh)) return;
    n.castShadow = true;
    n.frustumCulled = false;
    n.material = Array.isArray(n.material)
      ? n.material.map(material)
      : material(n.material);
    if (n.morphTargetDictionary?.Fcl_ALL_Angry !== undefined)
      self.faces.push(n);
    // a part of several materials is a group named for it, with a mesh for each
    if ([n.name, n.parent?.name].some((s) => s === "Bow" || s === "Arrow"))
      for (const m of [n.material].flat() as THREE.MeshToonMaterial[])
        self.bowParts.push([m, m.color.clone()]);
  });
  const box = new THREE.Box3().setFromObject(o);
  o.scale.setScalar((profile?.height ?? HEIGHT) / (box.max.y - box.min.y));
  o.position.y = self.baseY = -box.min.y * o.scale.y;
  body.add(o);
  // A profile's strides are in model metres: turn them into game units at this size.
  const k = o.scale.y * body.scale.y;
  self.stride = profile
    ? Object.fromEntries(
        Object.entries(profile.stride).map(([n, v]) => [n, v * k]),
      )
    : STRIDE;
  self.clipFor = profile ? (a) => profile.clips[a] : (a) => CLIP[a];
  self.weapon = o.getObjectByName("Mace");
  self.hips = o.getObjectByName("J_Bip_C_Hips");
  if (self.weapon) {
    self.grip.p.copy(self.weapon.position);
    self.grip.q.copy(self.weapon.quaternion);
    self.grip.s.copy(self.weapon.scale);
  }
  self.mixer = new THREE.AnimationMixer(o);
  const shot = model.clips.find((c) => c.name === ArmsLayer.CLIP);
  if (shot) self.arms = new ArmsLayer(o, shot);
  for (const c of model.clips) {
    if (c === shot) continue;
    const a = self.mixer.clipAction(c);
    if (!LOOPS.has(c.name)) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    self.clips.set(c.name, a);
  }
  self.measureSoles(box.min.y);
  self.measureMount();
  self.idle = IDLES.find((n) => self.clips.has(n)) ?? "Idle";
  self.ahead = self.clips.has("WalkForward") ? "WalkForward" : "Run"; // your hand-made walk when the model has it
  self.go(self.idle, 0);
}
