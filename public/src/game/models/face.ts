import * as THREE from "three";
import type { Look } from "../types";
import { TAU, canvasTexture } from "../util";
import { ball, cone, half, part, pill } from "./part";

/** Painted face on a transparent patch: two big anime eyes, brows, blush, mouth. */
export function faceTexture(eye: string, brow: string) {
  return canvasTexture(256, (g, s) => {
    for (const x of [0.27, 0.73]) {
      g.save();
      g.translate(x * s, s * 0.46);
      const m = x < 0.5 ? 1 : -1;
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(0, 4, 30, 40, 0, 0, TAU);
      g.fill();
      const iris = g.createLinearGradient(0, -34, 0, 42);
      iris.addColorStop(0, "#141020");
      iris.addColorStop(0.45, eye);
      iris.addColorStop(1, "#ffffff");
      g.fillStyle = iris;
      g.beginPath();
      g.ellipse(m * 3, 6, 23, 36, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#120c1c";
      g.beginPath();
      g.ellipse(m * 3, 6, 10, 18, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(m * 3 - 8, -10, 8, 11, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(m * 3 + 9, 20, 4.5, 0, TAU);
      g.fill();
      g.strokeStyle = "#1c1220";
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      g.ellipse(0, 4, 32, 42, 0, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
      g.strokeStyle = brow;
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(-26, -58 + m * -5);
      g.quadraticCurveTo(0, -72, 26, -58 + m * 5);
      g.stroke();
      g.fillStyle = "rgba(255,90,90,.28)";
      g.beginPath();
      g.ellipse(-m * 14, 62, 20, 10, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.strokeStyle = "#8a3a34";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.arc(s / 2, s * 0.72, 12, 0.25, Math.PI - 0.25);
    g.stroke();
  });
}

export function hairParts(l: Look): THREE.BufferGeometry[] {
  const c = l.hair,
    P: THREE.BufferGeometry[] = [
      part(half(0.4, 0.5), c, {
        p: [0, 0.33, -0.03],
        r: [-0.3, 0, 0],
        s: [1, 1.04, 1],
      }),
    ];
  for (let i = 0; i < 9; i++) {
    // fringe
    const a = (i - 4) * 0.29;
    P.push(
      part(cone(0.095, 0.3 + (i % 2) * 0.06, 5), c, {
        p: [0, 0.455 - Math.abs(i - 4) * 0.02, 0.318],
        r: [Math.PI - 0.2, 0, 0],
        s: [1, 1, 0.6],
      }).rotateY(a),
    );
  }
  for (const s of [-1, 1])
    P.push(
      part(pill(0.055, 0.2), c, {
        p: [s * 0.35, 0.28, 0.1],
        r: [0.1, 0, s * 0.1],
      }),
    );
  switch (l.hairStyle) {
    case "spiky":
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          e = 0.25 + (i / 16) * 1.2;
        P.push(
          part(cone(0.1, 0.3, 5), c, {
            p: [
              Math.sin(a) * Math.cos(e) * 0.36,
              0.36 + Math.sin(e) * 0.36,
              Math.cos(a) * Math.cos(e) * 0.36 - 0.08,
            ],
            r: [Math.cos(a) * (1.45 - e), 0, -Math.sin(a) * (1.45 - e)],
          }),
        );
      }
      break;
    case "long":
      for (let i = 0; i < 6; i++)
        P.push(
          part(pill(0.1, 0.52), c, {
            p: [(i - 2.5) * 0.115, 0.02, -0.27 + Math.abs(i - 2.5) * 0.035],
            r: [-0.12, 0, (i - 2.5) * 0.05],
          }),
        );
      break;
    case "twintail":
      for (const s of [-1, 1])
        P.push(
          part(ball(0.11), c, { p: [s * 0.38, 0.42, -0.1] }),
          part(pill(0.1, 0.34), c, {
            p: [s * 0.5, 0.16, -0.12],
            r: [0, 0, s * 0.35],
          }),
          part(cone(0.1, 0.34), c, {
            p: [s * 0.6, -0.16, -0.12],
            r: [Math.PI, 0, s * 0.15],
          }),
        );
      break;
    case "bob":
      P.push(part(ball(0.36), c, { p: [0, 0.22, -0.1], s: [1.06, 0.8, 0.85] }));
      break;
    case "bun":
      for (const s of [-1, 1])
        P.push(part(ball(0.15), c, { p: [s * 0.27, 0.64, -0.08] }));
      P.push(part(ball(0.33), c, { p: [0, 0.26, -0.1] }));
      break;
    case "ponytail":
      P.push(
        part(ball(0.09), l.trim, { p: [0, 0.52, -0.36] }),
        part(pill(0.1, 0.3), c, { p: [0, 0.38, -0.5], r: [0.7, 0, 0] }),
        part(cone(0.1, 0.5), c, {
          p: [0, 0.04, -0.58],
          r: [Math.PI - 0.1, 0, 0],
        }),
      );
      break;
  }
  return P;
}
