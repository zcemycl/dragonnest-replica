import * as THREE from "three";
import { cloneProp } from "../props";
import { TAU, canvasTexture, seeded } from "../util";

/** the paving is laid out for this half-width, and scaled to any other */
const PLAN = 29;

/** White where the paving survives: the square and four lanes, eaten away by earth and weeds. */
function wear() {
  return canvasTexture(1024, (g, s) => {
    const r = seeded(31),
      px = s / (PLAN * 2),
      mid = s / 2;
    const blot = (x: number, y: number, radius: number, tone: number) => {
      const fill = g.createRadialGradient(x, y, 0, x, y, radius);
      fill.addColorStop(0, `rgba(${tone},${tone},${tone},1)`);
      fill.addColorStop(0.55, `rgba(${tone},${tone},${tone},.85)`);
      fill.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
      g.fillStyle = fill;
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    g.fillStyle = "#000";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const an = r() * TAU,
        d = Math.sqrt(r()) * 19 * px;
      blot(mid + Math.sin(an) * d, mid + Math.cos(an) * d, 4 * px, 255);
    }
    for (let lane = 0; lane < 4; lane++)
      for (let d = 17; d < PLAN - 1; d += 0.8) {
        const an = (lane / 4) * TAU + (r() - 0.5) * 0.05;
        blot(
          mid + Math.sin(an) * d * px,
          mid + Math.cos(an) * d * px,
          2.4 * px,
          255,
        );
      }
    for (let i = 0; i < 150; i++)
      blot(r() * s, r() * s, (0.5 + r() * 2.2) * px, 0);
  });
}

/**
 * The old cobbled square, painted by FLUX and laid over the ground. `size` is its half-width and
 * `tile` the metres one repeat of the painting covers.
 */
export function plaza(scene: THREE.Scene, size = PLAN, tile = 7) {
  let map: THREE.Texture | null = null;
  cloneProp("village-cobble", 1)?.traverse((o) => {
    if (o instanceof THREE.Mesh) map = o.material.map;
  });
  if (!map) return;
  // a copy, so disposing the arena leaves the loaded prop's texture alone
  const paint = (map as THREE.Texture).clone();
  paint.wrapS = paint.wrapT = THREE.MirroredRepeatWrapping;
  paint.repeat.setScalar((size * 2) / tile);
  paint.anisotropy = 8;
  paint.needsUpdate = true;
  const alpha = wear();
  alpha.colorSpace = THREE.NoColorSpace;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 2, size * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: paint,
      alphaMap: alpha,
      color: 0xe6ded0,
      roughness: 0.93,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  floor.position.y = 0.012;
  floor.renderOrder = -1;
  floor.receiveShadow = true;
  scene.add(floor);
}
