import * as THREE from "three";
import type { Drawn, Solid } from "@/types";
import { FloorMesh } from "./floor-mesh";

const SEG = 32;
/** Unit circle points in a plane, as line segment pairs; `part` keeps only some of it (y ≥ 0, y ≤ 0). */
function circle(plane: "xy" | "zy" | "xz", part?: "top" | "bottom") {
  const pts: number[] = [];
  for (let i = 0; i < SEG; i++)
    for (const j of [i, i + 1]) {
      const a = (j / SEG) * Math.PI * 2,
        u = Math.cos(a),
        v = Math.sin(a);
      pts.push(
        ...(plane === "xy"
          ? [u, v, 0]
          : plane === "zy"
            ? [0, v, u]
            : [u, 0, v]),
      );
    }
  const keep: number[] = [];
  for (let i = 0; i < pts.length; i += 6) {
    const y = (pts[i + 1] + pts[i + 4]) / 2;
    if (!part || (part === "top" ? y >= -1e-6 : y <= 1e-6))
      keep.push(...pts.slice(i, i + 6));
  }
  return keep;
}
const lines = (pts: number[]) =>
  new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(pts, 3),
  );

type Part = "sphere" | "top" | "bottom" | "sides" | "box";
const WIRE: Record<Part, THREE.BufferGeometry> = {
  sphere: lines([...circle("xy"), ...circle("zy"), ...circle("xz")]),
  top: lines([...circle("xy", "top"), ...circle("zy", "top"), ...circle("xz")]),
  bottom: lines([
    ...circle("xy", "bottom"),
    ...circle("zy", "bottom"),
    ...circle("xz"),
  ]),
  sides: lines([
    1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, -1, 0, 1,
    -1,
  ]),
  box: new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
};
const FILL: Record<Part, THREE.BufferGeometry> = {
  sphere: new THREE.SphereGeometry(1, 16, 12),
  top: new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  bottom: new THREE.SphereGeometry(
    1,
    16,
    6,
    0,
    Math.PI * 2,
    Math.PI / 2,
    Math.PI / 2,
  ),
  sides: new THREE.CylinderGeometry(1, 1, 2, 16, 1, true),
  box: new THREE.BoxGeometry(1, 1, 1),
};

const UP = new THREE.Vector3(0, 1, 0);
const basis = new THREE.Matrix4();

const flat = () =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** One pooled shape: up to three wire parts and their fills, sharing one colour. */
export class Wire {
  readonly root = new THREE.Group();
  private readonly line = new THREE.LineBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  private readonly skin = new THREE.MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  private readonly wires = [0, 1, 2].map(
    () => new THREE.LineSegments<THREE.BufferGeometry>(WIRE.box, this.line),
  );
  private readonly fills = [0, 1, 2].map(
    () => new THREE.Mesh<THREE.BufferGeometry>(FILL.box, this.skin),
  );

  constructor() {
    this.root.add(...this.wires, ...this.fills);
    this.root.traverse((o) => (o.renderOrder = 999));
  }

  private part(
    i: number,
    kind: Part | null,
    fill: boolean,
    y = 0,
    s = new THREE.Vector3(1, 1, 1),
  ) {
    const w = this.wires[i],
      f = this.fills[i];
    w.visible = !!kind;
    f.visible = !!kind && fill;
    if (!kind) return;
    w.geometry = WIRE[kind];
    f.geometry = FILL[kind];
    for (const o of [w, f]) {
      o.position.set(0, y, 0);
      o.scale.copy(s);
    }
  }

  show(shape: Solid, color: number, fill: boolean, opacity: number) {
    this.root.visible = true;
    this.line.color.setHex(color);
    this.skin.color.setHex(color);
    this.line.opacity = opacity;
    this.skin.opacity = opacity * 0.22;
    this.place(shape, fill);
  }

  private place(s: Solid, fill: boolean) {
    const g = this.root;
    if (s.kind === "box") {
      g.position.copy(s.c);
      g.quaternion.setFromRotationMatrix(basis.makeBasis(...s.axes));
      this.part(0, "box", fill, 0, s.half.clone().multiplyScalar(2));
      this.part(1, null, fill);
      this.part(2, null, fill);
      return;
    }
    const axis = s.b.clone().sub(s.a),
      half = axis.length() / 2,
      r = new THREE.Vector3(s.r, s.r, s.r);
    g.position.copy(s.a).add(s.b).multiplyScalar(0.5);
    if (half < 1e-4) {
      g.quaternion.identity();
      this.part(0, "sphere", fill, 0, r);
      this.part(1, null, fill);
      this.part(2, null, fill);
      return;
    }
    g.quaternion.setFromUnitVectors(UP, axis.divideScalar(half * 2));
    this.part(0, "top", fill, half, r);
    this.part(1, "bottom", fill, -half, r);
    this.part(2, "sides", fill, 0, new THREE.Vector3(s.r, half, s.r));
  }

  hide() {
    this.root.visible = false;
  }
}

/** One pooled floor outline. */
export class FloorWire {
  private readonly line = flat();
  private readonly skin = flat();
  private readonly mesh = new FloorMesh(this.skin, this.line, 0.05, 0.1, 999);
  readonly root = this.mesh.root;

  show({ shape, color, fill }: Drawn, opacity: number) {
    if (shape.kind !== "floor") return;
    this.root.visible = true;
    this.line.color.setHex(color);
    this.skin.color.setHex(color);
    this.line.opacity = opacity;
    this.skin.opacity = opacity * (fill ? 0.3 : 0.12);
    this.mesh.set(shape);
  }
  hide() {
    this.root.visible = false;
  }
}
