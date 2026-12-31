import * as THREE from "three";
import { SCENE, SCENE_MAP } from "@/constants";
import { hud } from "../../store";
import { clamp, forward } from "../../util";
import type { Listen } from "./input";
import { lockPointer } from "./lab";
import type { GameHost } from "../host";
import { closeXray, openXray } from "./scene-xray";
import { openCull } from "./scene-cull";
import { minimapAt } from "./scene-minimap";

/** The X-ray view: the scene in 3D from above, with a map of the whole arena at the side. */
export function toggleSceneMap(self: GameHost) {
  if (!self.scene || hud.get().phase !== "play") return;
  const on = !hud.get().sceneMap;
  hud.set({ sceneMap: on });
  self.keys.clear();
  self.stick = null;
  self.drag = false;
  if (on) {
    // from behind your character, looking the way you face
    Object.assign(self.map, {
      x: self.heroPos.x,
      z: self.heroPos.z,
      panX: 0,
      panZ: 0,
      yaw: self.camYaw,
      pitch: SCENE_MAP.pitch,
    });
    self.world!.mapView = true;
    openXray(self);
    openCull(self);
    document.exitPointerLock?.();
    return;
  }
  closeXray(self);
  // straight back down to eye level, not sinking from the sky
  self.camera.position.y =
    self.world!.height(self.heroPos.x, self.heroPos.z) + SCENE.eye;
  if (!hud.get().paused) lockPointer(self);
}

/** The overhead eye: it follows your character, turned and zoomed as you like. */
export function mapCamera(self: GameHost) {
  const { camera, map, heroPos: H } = self;
  map.x = H.x + map.panX;
  map.z = H.z + map.panZ;
  const ground = self.world!.height(map.x, map.z),
    flat = map.distance * Math.cos(map.pitch),
    back = forward(map.yaw, -flat);
  camera.up.set(0, 1, 0);
  camera.position.set(
    map.x + back.x,
    ground + map.distance * Math.sin(map.pitch),
    map.z + back.z,
  );
  camera.lookAt(map.x, ground, map.z);
  if (camera.fov !== SCENE_MAP.fov) {
    camera.fov = SCENE_MAP.fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  self.center.set(0.5, 0.5);
}

/** The ground under a point of the screen (CSS pixels from the canvas's corner). */
function groundAt(self: GameHost, x: number, y: number) {
  const ray = new THREE.Raycaster(),
    at = new THREE.Vector3(),
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  ray.setFromCamera(
    new THREE.Vector2((x / self.w) * 2 - 1, 1 - (y / self.h) * 2),
    self.camera,
  );
  // the hills off the trail: meet the plane, then lift it to the ground found there
  for (let i = 0; i < 4; i++) {
    if (!ray.ray.intersectPlane(plane, at)) return null;
    plane.constant = -self.world!.height(at.x, at.z);
  }
  return at;
}

export function listenMap(self: GameHost, on: Listen) {
  const open = () =>
    hud.get().sceneMap && hud.get().phase === "play" && !hud.get().paused;
  const local = (e: PointerEvent) => {
    const box = self.canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top] as const;
  };
  let from: {
    x: number;
    y: number;
    moved: number;
    turn: boolean;
    onMap: boolean;
  } | null = null;
  on(self.canvas, "pointerdown", (e) => {
    if (!open() || (e.button !== 0 && e.button !== 2)) return;
    from = {
      x: e.clientX,
      y: e.clientY,
      moved: 0,
      turn: e.button === 2,
      onMap: !!minimapAt(self, ...local(e)),
    };
  });
  on(window, "pointermove", (e) => {
    if (!from || !open()) return;
    const dx = e.clientX - from.x,
      dy = e.clientY - from.y;
    from.x = e.clientX;
    from.y = e.clientY;
    from.moved += Math.abs(dx) + Math.abs(dy);
    if (from.onMap || from.moved < SCENE_MAP.click) return;
    const { map } = self;
    if (from.turn) {
      map.yaw -= dx * SCENE_MAP.turn;
      map.pitch = clamp(
        map.pitch + dy * SCENE_MAP.turn,
        SCENE_MAP.flattest,
        SCENE_MAP.steepest,
      );
      return;
    }
    // the ground is dragged with the pointer: metres to a pixel at the middle of the view
    const k =
        (2 *
          map.distance *
          Math.tan(THREE.MathUtils.degToRad(SCENE_MAP.fov / 2))) /
        self.h,
      ahead = forward(map.yaw, (dy * k) / Math.sin(map.pitch)),
      side = forward(map.yaw + Math.PI / 2, dx * k);
    map.panX += ahead.x + side.x;
    map.panZ += ahead.z + side.z;
  });
  on(window, "pointerup", (e) => {
    const was = from;
    from = null;
    if (!was || was.turn || !open() || was.moved >= SCENE_MAP.click) return;
    const [x, y] = local(e),
      at = was.onMap ? minimapAt(self, x, y) : groundAt(self, x, y);
    if (!at) return;
    // a click on the view places you without moving the eye; one on the side map takes it there
    const { map } = self;
    map.panX = was.onMap ? 0 : map.x - at.x;
    map.panZ = was.onMap ? 0 : map.z - at.z;
    self.heroPos.set(at.x, 0, at.z);
  });
  on(self.canvas, "wheel", (e) => {
    if (open())
      self.map.distance = clamp(
        self.map.distance * Math.exp(e.deltaY * 0.0012),
        SCENE_MAP.near,
        SCENE_MAP.far,
      );
  });
}
