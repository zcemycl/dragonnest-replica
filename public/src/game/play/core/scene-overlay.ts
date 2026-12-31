import * as THREE from "three";
import { hud } from "../../store";
import { forward } from "../../util";
import type { GameHost } from "../host";
import { viewWedge } from "./scene-cull";
import { drawMinimap } from "./scene-minimap";

/** Over the 3D view: your view cone and where you stand. Then the side map and the count. */
export function drawMap(self: GameHost) {
  const g = self.overlay,
    v = new THREE.Vector3(),
    H = self.heroPos,
    third = hud.get().sceneThird;
  /** On the screen, or null when behind the overhead eye. */
  const at = (x: number, z: number) => {
    v.set(x, self.world!.height(x, z) + 0.05, z);
    v.applyMatrix4(self.camera.matrixWorldInverse);
    if (v.z > -self.camera.near) return null;
    v.applyMatrix4(self.camera.projectionMatrix);
    return [(v.x * 0.5 + 0.5) * self.w, (0.5 - v.y * 0.5) * self.h] as const;
  };
  const line = (a: number[], b: number[], color: string) => {
    // in short steps, so that a line running behind the eye is only cut there
    let last = at(a[0], a[1]);
    for (let i = 1; i <= 24; i++) {
      const next = at(
        a[0] + ((b[0] - a[0]) * i) / 24,
        a[1] + ((b[1] - a[1]) * i) / 24,
      );
      if (last && next) {
        g.beginPath();
        g.moveTo(...last);
        g.lineTo(...next);
        g.lineWidth = 2;
        g.strokeStyle = color;
        g.stroke();
      }
      last = next;
    }
  };
  // the camera: at your eyes, or out behind your shoulder; its cone is what is kept
  const { eye, half, far } = viewWedge(self),
    from = [eye.x, eye.z],
    rim = Array.from({ length: 13 }, (_, i) => {
      const p = forward(self.camYaw - half + (i / 12) * half * 2, far).add(eye);
      return [p.x, p.z];
    });
  line(from, rim[0], "#7ee7ff");
  line(from, rim[12], "#7ee7ff");
  for (let i = 1; i < rim.length; i++) line(rim[i - 1], rim[i], "#7ee7ff");
  if (third) line(from, [H.x, H.z], "#7ee7ff");
  const you = at(H.x, H.z);
  if (you) {
    g.beginPath();
    g.arc(...you, 9, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.strokeStyle = "#ffd23e";
    g.stroke();
  }
  drawMinimap(self);
  const { monsters, scenery, total } = self.shown;
  g.font = '600 14px "Saira Variable", sans-serif';
  g.textAlign = "center";
  g.fillStyle = "#ffffff";
  g.fillText(
    `In view: ${monsters} of ${self.foes.length} monsters · ${scenery} of ${total} scenery`,
    self.w / 2,
    self.h - 16,
  );
}
