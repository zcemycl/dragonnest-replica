import * as THREE from "three";
import { SCENE, SCENE_MAP } from "@/constants";
import { Foe } from "../../foe";
import type { FoeKind } from "../../models";
import { clamp, damp, dampAngle, forward, rand } from "../../util";
import { ZONES, confine, outside } from "../../world";
import { keepOut } from "../../world/solids";
import { TRAIL_WAVES } from "../constants";
import type { GameHost } from "../host";
import { held } from "../combat/targets";
import { collide } from "../combat/collide";
import { moveShots } from "../combat/shots";
import { as } from "./timing";
import { view } from "./aim";
import { mapCamera } from "./scene-map";
import { hud } from "../../store";

/** Rows of monsters facing back down -z, the big ones behind. */
function stand(self: GameHost, kinds: FoeKind[], x: number, z: number) {
  const order: FoeKind[] = ["grunt", "thrower", "brute", "boss"],
    sorted = [...kinds].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  sorted.forEach((kind, i) => {
    const row = Math.floor(i / SCENE.row),
      inRow = Math.min(SCENE.row, sorted.length - row * SCENE.row),
      at = new THREE.Vector3(
        x + ((i % SCENE.row) - (inRow - 1) / 2) * SCENE.gap[0],
        0,
        z + row * SCENE.gap[1],
      );
    const foe = new Foe(kind, self.specs.get(kind)!, at, 1);
    keepOut(at, foe.radius);
    foe.stand(at, Math.PI);
    self.foes.push(foe);
    self.world!.scene.add(foe.rig.root);
  });
}

/** Puts you in the arena as a looker-on: no weapon, no waves, the monsters standing where you can see them. */
export function enterScene(self: GameHost) {
  const { mist } = self.world!.def;
  self.map.distance = SCENE_MAP.distance;
  self.zoom = 1;
  self.heroPos.set(0, 0, mist ? 0 : SCENE.startZ);
  self.camYaw = self.yaw = self.camPitch = 0;
  if (mist)
    ZONES.forEach((zone, i) => stand(self, TRAIL_WAVES[i], zone.x, zone.z));
  else stand(self, SCENE.village, 0, 0);
}

/** Lets the monsters near you attack, or sends them all back to where they stood. */
export function toggleSceneAttack(self: GameHost) {
  if (!self.scene || hud.get().phase !== "play") return;
  const on = !hud.get().sceneAttack;
  hud.set({ sceneAttack: on, hurt: 0 });
  if (on) return;
  for (const s of self.shots) s.mesh.removeFromParent();
  self.shots = [];
  self.timers = [];
  self.fx.clear();
  self.trauma = 0;
  for (const f of self.foes) f.stand(f.spot, Math.PI);
}

export function lookBy(self: GameHost, dx: number, dy: number, step: number) {
  self.camYaw -= dx * step;
  self.camPitch = clamp(self.camPitch + dy * step, -SCENE.tilt, SCENE.tilt);
}

export function stepScene(self: GameHost, dt: number) {
  const H = self.heroPos,
    // placed off the trail you are free to roam; on it, its edges hold you
    free = outside(H.x, H.z),
    way = held(self),
    turn = (self.keys.has("KeyQ") ? 1 : 0) - (self.keys.has("KeyE") ? 1 : 0);
  self.camYaw += turn * dt * 2.2;
  if (way !== null) {
    const run = self.keys.has("ShiftLeft") || self.keys.has("ShiftRight");
    H.add(forward(self.camYaw + way, (run ? SCENE.run : SCENE.walk) * dt));
  }
  self.yaw = self.camYaw; // where their blows find you
  const attack = hud.get().sceneAttack;
  for (const f of self.foes) {
    const dx = H.x - f.pos.x,
      dz = H.z - f.pos.z,
      d = Math.hypot(dx, dz),
      min = f.radius + SCENE.body;
    // the far ones keep their places; one already mid-attack sees it through
    if (attack && (d < SCENE.notice || f.state !== "move")) {
      f.update(dt, self.game);
      continue;
    }
    if (!attack && d < min && d > 1e-4) {
      H.x = f.pos.x + (dx / d) * min;
      H.z = f.pos.z + (dz / d) * min;
    }
    // they watch you when you come near
    const face = d < SCENE.notice ? Math.atan2(dx, dz) : Math.PI;
    f.yaw = dampAngle(f.yaw, face, 3, dt);
    f.rig.update(dt, 0, 0);
    f.sync();
  }
  if (attack) stepAttacks(self, dt, free);
  if (!free) confine(H, SCENE.body);
  keepOut(H, SCENE.body);
  stepBody(self, dt, way);
}

/** Your own body, seen in third person and from above. */
function stepBody(self: GameHost, dt: number, way: number | null) {
  const hero = self.hero!,
    { x, z } = self.heroPos,
    { sceneThird, sceneMap } = hud.get(),
    run = self.keys.has("ShiftLeft") || self.keys.has("ShiftRight");
  hero.root.visible = sceneThird || sceneMap;
  hero.root.position.set(x, self.world!.height(x, z), z);
  hero.root.rotation.y = self.camYaw;
  hero.update(dt, way === null ? 0 : run ? SCENE.run : SCENE.walk, 0, {
    x: Math.sin(way ?? 0),
    z: Math.cos(way ?? 0),
    turn: 0,
    look: 0,
  });
}

/** What their attacks leave in flight: falling rocks, lobbed bombs and the effects. */
function stepAttacks(self: GameHost, dt: number, free: boolean) {
  for (let i = self.timers.length - 1; i >= 0; i--) {
    const t = self.timers[i];
    t.t -= dt;
    if (t.t > 1e-6) continue;
    self.timers.splice(i, 1);
    as(self, t, t.fn);
  }
  const { x, z } = self.heroPos;
  collide(self);
  // it would drag you back to the trail from where you were placed
  if (free) self.heroPos.set(x, 0, z);
  moveShots(self, dt, dt);
  self.fx.update(dt);
  self.debugTools.xray.age(dt);
}

export function sceneCamera(self: GameHost, dt: number) {
  const { camera, heroPos: H } = self,
    { sceneThird, sceneMap } = hud.get(),
    ground = self.world!.height(H.x, H.z);
  self.trauma = Math.max(0, self.trauma - dt * 1.9);
  // third person is the fight's own camera, behind the shoulder
  self.camDist = SCENE.back * self.zoom;
  self.camAt.set(H.x, ground + SCENE.chest, H.z);
  const { eye, dir } = view(self);
  self.camPos.copy(eye);
  if (sceneMap) return mapCamera(self);
  const shake = self.trauma * self.trauma * 0.2;
  if (sceneThird) camera.position.copy(eye);
  else
    camera.position.set(
      H.x,
      damp(camera.position.y, ground + SCENE.eye, 12, dt),
      H.z,
    );
  camera.lookAt(
    camera.position.x + dir.x,
    camera.position.y + dir.y + rand(-shake, shake),
    camera.position.z + dir.z,
  );
  const fov = sceneThird ? SCENE.backFov : SCENE.fov;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  self.center.set(0.5, 0.5);
}

export function toggleSceneView(self: GameHost) {
  if (!self.scene || hud.get().phase !== "play") return;
  const third = !hud.get().sceneThird;
  hud.set({ sceneThird: third });
  // as in a fight, third person fades what stands between the camera and you
  self.world!.openView = !third;
}
