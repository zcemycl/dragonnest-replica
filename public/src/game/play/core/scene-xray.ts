import * as THREE from "three";
import type { GameHost } from "../host";

/**
 * Clears the air for the view from above: no mist sheets and no fog. The scenery stays solid, as
 * see-through models show their unlit insides and turn dark. `closeXray` puts it all back.
 */
export function openXray(self: GameHost) {
  const world = self.world!;
  world.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material;
    if (!(m instanceof THREE.ShaderMaterial && m.uniforms.uOpacity)) return;
    const shown = o.visible;
    o.visible = false;
    self.unfade.push(() => (o.visible = shown));
  });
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
