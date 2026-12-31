import type { GameHost } from "../host";
import { hud } from "../../store";

export function enterLab(self: GameHost) {
  const o = self.orb;
  document.exitPointerLock?.();
  self.mouse = self.drag = false;
  o.at.copy(self.heroPos).setY(self.heroPos.y + 1);
  o.pan.set(0, 0, 0);
  o.yaw = self.camYaw + Math.PI;
  o.pitch = 0.22;
  o.dist = self.camDist;
  o.view = 2;
}

export function nextView(self: GameHost) {
  const o = self.orb;
  o.view = (o.view + 1) % 4;
  o.yaw = self.yaw + [0.35, -Math.PI / 2, Math.PI, Math.PI / 2][o.view];
  o.pitch = 0.18;
  o.pan.set(0, 0, 0);
}

export function nextPace(self: GameHost) {
  self.pace =
    self.pace === 1
      ? 0.5
      : self.pace === 0.5
        ? 0.25
        : self.pace === 0.25
          ? 0
          : 1;
  if (self.pace > 0) self.paceWas = self.pace;
  hud.set({ pace: self.pace });
}

export function toggleFreeze(self: GameHost) {
  if (self.pace === 0) self.pace = self.paceWas || 1;
  else {
    self.paceWas = self.pace;
    self.pace = 0;
  }
  hud.set({ pace: self.pace });
}

export function lockPointer(self: GameHost) {
  // the X-ray map needs the pointer free
  if (hud.get().touch || hud.get().sceneMap) return;
  const ask = (o?: object) => {
    try {
      return Promise.resolve(
        (self.canvas.requestPointerLock as (o?: object) => unknown).call(
          self.canvas,
          o,
        ),
      );
    } catch (e) {
      return Promise.reject(e);
    }
  };
  ask({ unadjustedMovement: true })
    .catch((e) => (e?.name === "NotSupportedError" ? ask() : undefined))
    .catch(() => {
      /* refused: right-drag and Q/E still turn the view */
    });
}

export function resize(self: GameHost) {
  self.w = self.canvas.clientWidth || window.innerWidth;
  self.h = self.canvas.clientHeight || window.innerHeight;
  self.renderer.setPixelRatio(self.dpr);
  self.renderer.setSize(self.w, self.h, false);
  self.post.setSize(self.w, self.h, self.dpr);
  const o = self.overlay.canvas,
    k = Math.min(2, window.devicePixelRatio);
  o.width = self.w * k;
  o.height = self.h * k;
  self.overlay.setTransform(k, 0, 0, k, 0, 0);
  self.camera.aspect = self.w / self.h;
  self.camera.updateProjectionMatrix();
}
