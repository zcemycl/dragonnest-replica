import * as THREE from "three";
import { Post } from "../post";
import { hud } from "../store";
import type { GameHost } from "./host";
import { EXPOSURE } from "./defs-2";
import { listen } from "./fn-28";
import { preview } from "./fn-1";
import { resize } from "./fn-27";

export function boot(self: GameHost, overlay: HTMLCanvasElement) {
  self.renderer = new THREE.WebGLRenderer({
    canvas: self.canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  self.renderer.shadowMap.enabled = true;
  self.renderer.shadowMap.type = THREE.PCFShadowMap;
  self.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  self.renderer.toneMappingExposure = EXPOSURE;
  self.overlay = overlay.getContext("2d")!;
  self.post = new Post(self.renderer);
  self.dpr = Math.min(window.devicePixelRatio, 1.75);
  listen(self);
  resize(self);
  preview(self, hud.get().classId);
  if (hud.get().picked) self.stage.choose(hud.get().classId);
  self.last = performance.now();
  self.raf = requestAnimationFrame(self.frame);
}
