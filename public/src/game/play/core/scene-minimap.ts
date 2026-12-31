import { SCENE_MAP } from "@/constants";
import { forward } from "../../util";
import { TRAIL, ZONES } from "../../world";
import type { GameHost } from "../host";
import { seen, viewWedge } from "./scene-cull";

/** The panel down the right side, and how the arena's ground is laid on it. Up is up the trail. */
function frame(self: GameHost) {
  const [x0, x1, z0, z1] = self.world!.def.mist
      ? SCENE_MAP.trail
      : SCENE_MAP.circle,
    w = Math.min(SCENE_MAP.width, self.w * 0.3),
    h = self.h - 24,
    k = Math.min(w / (x1 - x0), h / (z1 - z0)),
    left = self.w - w - 12;
  return {
    left,
    top: 12,
    w,
    h,
    k,
    // right on the map is the walker's right, which is -x
    at: (x: number, z: number) =>
      [
        left + w / 2 - (x - (x0 + x1) / 2) * k,
        12 + h / 2 - (z - (z0 + z1) / 2) * k,
      ] as const,
    ground: (px: number, py: number) => ({
      x: (x0 + x1) / 2 - (px - left - w / 2) / k,
      z: (z0 + z1) / 2 - (py - 12 - h / 2) / k,
    }),
  };
}

/** The ground under a point of the screen, if that point is on the side map. */
export function minimapAt(self: GameHost, px: number, py: number) {
  const f = frame(self);
  if (px < f.left || px > f.left + f.w || py < f.top || py > f.top + f.h)
    return null;
  return f.ground(px, py);
}

/** The whole arena from straight above: the ground, what is kept and what is removed, and you. */
export function drawMinimap(self: GameHost) {
  const g = self.overlay,
    f = frame(self),
    H = self.heroPos;
  const dot = (x: number, z: number, r: number, color: string) => {
    g.beginPath();
    g.arc(...f.at(x, z), r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  };
  g.save();
  g.fillStyle = "rgba(8,6,14,.82)";
  g.fillRect(f.left, f.top, f.w, f.h);
  g.beginPath();
  g.rect(f.left, f.top, f.w, f.h);
  g.clip();
  // the walkable ground
  g.fillStyle = g.strokeStyle = "#2f4236";
  if (self.world!.def.mist) {
    g.lineWidth = 13 * f.k;
    g.lineCap = g.lineJoin = "round";
    g.beginPath();
    TRAIL.forEach((p, i) =>
      i ? g.lineTo(...f.at(...p)) : g.moveTo(...f.at(...p)),
    );
    g.stroke();
    for (const c of ZONES) dot(c.x, c.z, c.r * f.k, "#2f4236");
  } else dot(0, 0, 25 * f.k, "#2f4236");
  // trees and large props: bright while kept, faint once removed
  const all = !self.cull || self.shown.scenery === self.shown.total;
  const wedge = viewWedge(self);
  for (const [x, z, r] of self.landmarks)
    dot(
      x,
      z,
      1.6,
      all || seen(wedge, x, z, r) ? "#8fd694" : "rgba(143,214,148,.18)",
    );
  for (const foe of self.foes)
    dot(
      foe.pos.x,
      foe.pos.z,
      foe.heavy ? 4 : 2.5,
      foe.rig.root.visible ? SCENE_MAP.dots[foe.kind] : "rgba(255,255,255,.25)",
    );
  const { eye, half, far } = wedge;
  g.beginPath();
  g.moveTo(...f.at(eye.x, eye.z));
  for (let i = 0; i <= 12; i++) {
    const p = forward(self.camYaw - half + (i / 12) * half * 2, far).add(eye);
    g.lineTo(...f.at(p.x, p.z));
  }
  g.closePath();
  g.fillStyle = "rgba(126,231,255,.16)";
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = "#7ee7ff";
  g.stroke();
  dot(H.x, H.z, 5, "#ffd23e");
  g.restore();
}
