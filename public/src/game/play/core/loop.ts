import { EXPOSURE } from "../constants";
import { moveCamera, orbitCamera } from "./camera";
import { resize } from "./lab";
import { drawOverlay, pushHud } from "./overlay";
import { sceneCamera, stepScene } from "./scene";
import { drawMap } from "./scene-overlay";
import { countFrame, drawPerf } from "./scene-perf";
import { simulate } from "./simulate";
import { frozen, orbiting } from "./state";
import type { GameHost } from "../host";
import { hud } from "../../store";

export function frame(self: GameHost, now: number) {
  self.raf = requestAnimationFrame(self.frame);
  const raw = (now - self.last) / 1000;
  self.last = now;
  tune(self, raw);
  tick(self, Math.min(0.05, raw));
}

export function tune(self: GameHost, raw: number) {
  // the preview keeps one resolution, so its frame rates can be compared
  if (document.hidden || raw > 0.5 || self.scene) return;
  if (raw > 1 / 42) {
    self.slowFrames++;
    self.fastFrames = 0;
  } else {
    self.fastFrames++;
    self.slowFrames = Math.max(0, self.slowFrames - 1);
  }
  const top = Math.min(window.devicePixelRatio, 1.75);
  if (self.slowFrames > 50 && self.dpr > 0.65) {
    self.dpr = Math.max(0.65, self.dpr - 0.2);
    self.slowFrames = 0;
    resize(self);
  } else if (self.fastFrames > 900 && self.dpr < top) {
    self.dpr = Math.min(top, self.dpr + 0.15);
    self.fastFrames = 0;
    resize(self);
  }
}

export function tick(self: GameHost, real: number) {
  const s = hud.get();
  self.debugTools.frame();
  self.renderer.toneMappingExposure = EXPOSURE * self.debugTools.brightness;
  if (
    s.phase === "select" ||
    s.phase === "splash" ||
    !self.world ||
    !self.hero
  ) {
    self.stage.update(real, self.w / self.h);
    self.post.setScene(self.stage.scene, self.stage.camera);
    self.overlay.clearRect(0, 0, self.w, self.h);
    self.center.set(0.5, 0.45);
    self.post.render(real, self.center);
    return;
  }
  if (self.scene) {
    const dt = s.paused ? 0 : real;
    if (dt) {
      stepScene(self, dt);
      // from above, the scenery keeps up with the middle of the map
      const focus = s.sceneMap
        ? self.aimed.set(self.map.x, 0, self.map.z)
        : self.heroPos;
      self.world.update(dt, focus, self.camera.position);
      sceneCamera(self, dt);
      self.cull?.();
    }
    self.overlay.clearRect(0, 0, self.w, self.h);
    if (s.sceneMap) drawMap(self);
    self.post.setScene(self.world.scene, self.camera);
    // counted over every pass of the frame, not only the last
    const { info } = self.renderer;
    info.autoReset = false;
    info.reset();
    self.post.render(dt, self.center);
    info.autoReset = true;
    self.perf.calls = info.render.calls;
    self.perf.triangles = info.render.triangles;
    if (dt) countFrame(self);
    drawPerf(self);
    return;
  }
  if (!s.paused) {
    let k = 1;
    if (self.stop > 0) {
      self.stop -= real;
      k = 0.06;
    } else if (self.slowT > 0) {
      self.slowT -= real;
      k = self.slow;
    }
    if (self.practice) k *= self.pace;
    if (s.phase === "play") {
      if (!frozen(self) && !self.debugTools.waiting()) simulate(self, real * k);
    } else {
      self.fx.update(real * 0.6);
      self.hero.update(real, 0, 0);
      for (const f of self.foes) f.rig.update(real, 0, f.pos.y);
      self.camYaw += real * 0.12;
    }
    self.world.update(
      frozen(self) ? 0 : real * Math.max(k, 0.2),
      self.heroPos,
      self.camera.position,
    );
    moveCamera(self, real);
    if (orbiting(self)) orbitCamera(self, real);
  }
  self.post.setScene(self.world.scene, self.camera);
  self.post.render(s.paused || frozen(self) ? 0 : real, self.center);
  drawOverlay(self, s.paused || frozen(self) ? 0 : real);
  self.hudT -= real;
  if (self.hudT <= 0) {
    self.hudT = 0.08;
    pushHud(self);
  }
}
