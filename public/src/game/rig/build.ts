import * as THREE from "three";
import type { RigSpec } from "../models";
import { SkinDriver } from "../skin";
import { Rig } from "./Rig";
import { skinMaterial, outlineMaterial, blobGeo, blobMat } from "./helpers-3";

export function buildRig(self: Rig, spec: RigSpec) {
  const { dims: d } = spec;
  self.mat = skinMaterial(self.glow);
  const add = (to: THREE.Group, g?: THREE.BufferGeometry) => {
    if (!g) return;
    const m = new THREE.Mesh(g, self.mat);
    m.castShadow = true;
    m.receiveShadow = true;
    to.add(m);
    if (spec.outline) {
      const o = new THREE.Mesh(g, outlineMaterial);
      o.userData.noGhost = true;
      to.add(o);
    }
  };
  if (!spec.model) {
    add(self.torso, spec.torso);
    add(self.head, spec.head);
    add(self.aL, spec.armL);
    add(self.aR, spec.armR);
    add(self.lL, spec.legL);
    add(self.lR, spec.legR);
    add(self.weapon, spec.weapon);
    add(self.off, spec.offhand);
  }
  if (spec.face && !spec.model) {
    self.faceMat = new THREE.MeshBasicMaterial({
      map: spec.face,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const f = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.353,
        20,
        16,
        Math.PI / 2 - 0.72,
        1.44,
        1.02,
        1.12,
      ),
      self.faceMat,
    );
    f.position.y = 0.3;
    f.scale.set(1, 0.95, 0.97);
    f.userData.noGhost = true;
    self.head.add(f);
  }
  self.hips.position.y = d.hip;
  self.head.position.y = d.torso;
  self.aL.position.set(d.shoulder, d.torso * 0.84, 0);
  self.aR.position.set(-d.shoulder, d.torso * 0.84, 0);
  self.lL.position.x = d.legGap;
  self.lR.position.x = -d.legGap;
  for (const a of [self.aL, self.aR, self.hips, self.torso])
    a.rotation.order = "YXZ";
  // Weapons point up in their own space; the extra turn makes them point forward from a hanging hand.
  for (const [g, a] of [
    [self.weapon, self.aR],
    [self.off, self.aL],
  ] as const) {
    const h = new THREE.Group();
    h.rotation.x = Math.PI / 2;
    h.position.y = -d.arm;
    h.add(g);
    a.add(h);
  }
  self.torso.add(self.head, self.aL, self.aR);
  self.hips.add(self.torso, self.lL, self.lR);
  self.body.add(self.hips);
  self.body.scale.setScalar(spec.scale);
  self.blob = new THREE.Mesh(blobGeo, blobMat);
  self.blob.scale.setScalar((d.shoulder * 2 + 0.6) * spec.scale);
  self.blob.userData.noGhost = true;
  self.blob.renderOrder = 1;
  self.root.add(self.body, self.blob);
  if (spec.model) {
    self.skin = new SkinDriver(
      spec.model,
      self.body,
      (src) => {
        const m = skinMaterial(self.glow, src);
        self.skinMats.push(m);
        return m;
      },
      spec.skin,
    );
  }
}
