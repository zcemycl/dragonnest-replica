import * as THREE from "three";
import { FLOOR_CORNERS } from "@/constants";
import type { Floor } from "@/types";

const MAX = FLOOR_CORNERS.max;
const buffer = (n: number) =>
  new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );

/** A floor outline drawn flat: filled, with a line round it. */
export class FloorMesh {
  readonly root = new THREE.Group();
  private readonly fill = new THREE.BufferGeometry();
  private readonly edge = new THREE.BufferGeometry();

  /** width: of the line (m); lift: height above the ground. */
  constructor(
    fill: THREE.Material,
    edge: THREE.Material,
    private readonly width: number,
    private readonly lift: number,
    order = 0,
  ) {
    this.fill
      .setAttribute("position", buffer(MAX))
      .setIndex(new THREE.BufferAttribute(new Uint16Array(MAX * 3), 1));
    this.edge
      .setAttribute("position", buffer(MAX * 4))
      .setIndex(
        Array.from({ length: MAX }, (_, i) =>
          [0, 1, 2, 2, 1, 3].map((v) => i * 4 + v),
        ).flat(),
      );
    for (const [geo, mat] of [
      [this.fill, fill],
      [this.edge, edge],
    ] as const) {
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.renderOrder = order;
      this.root.add(m);
    }
  }

  set({ points, y }: Floor) {
    const n = Math.min(points.length, MAX),
      pos = this.fill.attributes.position,
      line = this.edge.attributes.position,
      h = y + this.lift;
    for (let i = 0; i < n; i++) {
      const a = points[i],
        b = points[(i + 1) % n],
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        w = this.width / 2,
        ux = ((b.x - a.x) / l) * w,
        uz = ((b.z - a.z) / l) * w;
      pos.setXYZ(i, a.x, h, a.z);
      // each side runs half a width past its corners, so they close
      line.setXYZ(i * 4, a.x - ux - uz, h, a.z - uz + ux);
      line.setXYZ(i * 4 + 1, a.x - ux + uz, h, a.z - uz - ux);
      line.setXYZ(i * 4 + 2, b.x + ux - uz, h, b.z + uz + ux);
      line.setXYZ(i * 4 + 3, b.x + ux + uz, h, b.z + uz - ux);
    }
    const index = this.fill.index!,
      faces = THREE.ShapeUtils.triangulateShape(
        points.slice(0, n).map((p) => new THREE.Vector2(p.x, p.z)),
        [],
      ).flat();
    (index.array as Uint16Array).set(faces);
    pos.needsUpdate = line.needsUpdate = index.needsUpdate = true;
    this.fill.setDrawRange(0, faces.length);
    this.edge.setDrawRange(0, n * 6);
  }

  dispose() {
    this.fill.dispose();
    this.edge.dispose();
  }
}
