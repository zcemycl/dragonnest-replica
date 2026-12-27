import * as THREE from "three";
import type { Tint } from "../types";
import { vfxGeometry } from "../vfx";
import type { Fx } from "./Fx";
import {
  slashMaterial,
  ringMaterial,
  shockMaterial,
  burstMaterial,
  energyMaterial,
  petalMaterial,
} from "./helpers-1";
import {
  domeMaterial,
  discMaterial,
  boltMaterial,
  crystalMaterial,
  runeMaterial,
  crackMaterial,
  warnMaterial,
  ghostMaterial,
  PLANE,
} from "./helpers-2";

export function buildFx(self: Fx) {
  self.root.add(self.dust.mesh, self.fire.mesh, self.glow.mesh);
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0xffffff, 0, 24, 1.4);
    self.root.add(l);
    self.lights.push({ l, t: 1, life: 1, power: 0 });
  }
  // Tiny permanent copies keep every shader compiled, so the first cast doesn't hitch.
  const t: Tint = [0xffffff, 0xffffff, 0xffffff],
    keep = new THREE.Group();
  keep.position.y = -20;
  keep.scale.setScalar(0.001);
  for (const make of [
    slashMaterial,
    ringMaterial,
    shockMaterial,
    burstMaterial,
    energyMaterial,
    petalMaterial,
    domeMaterial,
    discMaterial,
    boltMaterial,
    crystalMaterial,
    runeMaterial,
    crackMaterial,
    ghostMaterial,
    () => warnMaterial(true),
  ]) {
    const q = new THREE.Mesh(PLANE, make(t));
    q.frustumCulled = false;
    keep.add(q);
  }
  const stone = new THREE.InstancedMesh(
    vfxGeometry("chunk_0"),
    self.solid(0xffffff),
    1,
  );
  stone.setMatrixAt(0, new THREE.Matrix4());
  stone.frustumCulled = false;
  stone.castShadow = true;
  keep.add(stone);
  self.root.add(keep);
}
