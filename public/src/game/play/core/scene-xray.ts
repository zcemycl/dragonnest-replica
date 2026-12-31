import * as THREE from "three";
import { SCENE_MAP } from "@/constants";
import type { GameHost } from "../host";

/** Makes the scenery see-through and lifts the fog; `closeXray` puts it all back. */
export function openXray(self: GameHost) {
  const world = self.world!,
    skip = new Set<THREE.Object3D>([
      self.hero!.root,
      ...self.foes.map((f) => f.rig.root),
    ]),
    seen = new Set<THREE.Material>();
  const fade = (m: THREE.Material) => {
    if (seen.has(m)) return;
    seen.add(m);
    const { transparent, opacity, depthWrite } = m;
    Object.assign(m, {
      transparent: true,
      opacity: SCENE_MAP.fade,
      depthWrite: false,
      needsUpdate: true,
    });
    self.unfade.push(() =>
      Object.assign(m, { transparent, opacity, depthWrite, needsUpdate: true }),
    );
  };
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.Material;
      if (o.userData.shared) fade(m);
      // the sheets of mist would only veil the ground
      else if (m instanceof THREE.ShaderMaterial && m.uniforms.uOpacity) {
        const shown = o.visible;
        o.visible = false;
        self.unfade.push(() => (o.visible = shown));
      }
    }
    o.children.forEach(walk);
  };
  walk(world.scene);
  const fog = world.scene.fog as THREE.Fog,
    { near, far } = fog;
  fog.near = 1e5;
  fog.far = 1e5 + 1;
  self.unfade.push(() => Object.assign(fog, { near, far }));
}

/** Undoes the X-ray view; safe to call when it is not on. */
export function closeXray(self: GameHost) {
  self.unfade.splice(0).forEach((f) => f());
  self.camera.up.set(0, 1, 0);
  if (self.world) self.world.mapView = false;
}
