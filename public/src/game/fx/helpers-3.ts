import * as THREE from "three";
import { type CrossPart, crossParts, rememberCross } from "./helpers-2";

export function crossGeometry() {
  if (crossParts) return crossParts;
  const extrude = (pts: [number, number][], depth: number, bevel: number) => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    }).translate(0, 0, -depth / 2);
  };
  const blade = (w: number, tip: number, shoulder: number) =>
    [
      [0, -tip],
      [w, -shoulder],
      [w, shoulder],
      [0, tip],
      [-w, shoulder],
      [-w, -shoulder],
    ] as [number, number][];
  const flare = (k: number) => {
    const h: [number, number][] = [
      [0, 0.3],
      [1.35, 0.2],
      [1.95, 0.56],
      [1.95, -0.56],
      [1.35, -0.2],
      [0, -0.3],
    ];
    const r = h.map(([x, y]) => [x * k, y * k] as [number, number]);
    return [
      ...r,
      ...r
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y] as [number, number]),
    ].reverse();
  };
  const gem = (r: number) =>
    new THREE.OctahedronGeometry(r, 0).scale(1, 1.3, 0.55);
  const parts: CrossPart[] = [
    {
      g: extrude(blade(0.46, 4.15, 2.55), 0.2, 0.05),
      mat: "gold",
      at: [0, 0, 0],
    }, // the gold rim
    {
      g: extrude(blade(0.34, 3.85, 2.45), 0.32, 0.05),
      mat: "white",
      at: [0, 0, 0],
    }, // the white blade
    { g: new THREE.BoxGeometry(0.05, 6.6, 0.44), mat: "gold", at: [0, 0, 0] }, // the ridge down its middle
    { g: extrude(flare(1), 0.4, 0.05), mat: "gold", at: [0, 0, 0] }, // the crossbar
    {
      g: extrude(
        flare(0.78).map(([x, y]) => [x, y * 0.7]),
        0.5,
        0.03,
      ),
      mat: "white",
      at: [0, 0, 0],
    },
    {
      g: new THREE.CylinderGeometry(0.52, 0.52, 0.56, 24).rotateX(Math.PI / 2),
      mat: "gold",
      at: [0, 0, 0],
    }, // the medallion
    {
      g: new THREE.TorusGeometry(0.5, 0.07, 8, 28),
      mat: "gold",
      at: [0, 0, 0.3],
    },
    {
      g: new THREE.TorusGeometry(0.5, 0.07, 8, 28),
      mat: "gold",
      at: [0, 0, -0.3],
    },
    { g: gem(0.3), mat: "blue", at: [0, 0, 0.3] },
    { g: gem(0.3), mat: "blue", at: [0, 0, -0.3] },
  ];
  for (const x of [-1.72, 1.72])
    for (const z of [0.24, -0.24])
      parts.push({ g: gem(0.14), mat: "red", at: [x, 0, z] });
  for (const y of [-1.05, -1.3, 1.05, 1.3])
    parts.push({
      g: new THREE.BoxGeometry(0.98, 0.12, 0.46),
      mat: "gold",
      at: [0, y, 0],
    }); // bands, mirrored
  for (const y of [-2.2, 2.2])
    parts.push(
      { g: gem(0.12), mat: "blue", at: [0, y, 0.2] },
      { g: gem(0.12), mat: "blue", at: [0, y, -0.2] },
    );
  return rememberCross(parts);
}
