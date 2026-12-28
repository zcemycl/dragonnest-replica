import * as THREE from "three";
import { LOBBY, LOBBY_START } from "@/constants";
import type { Lobby } from "./lobby";
import type { Rig } from "./rig";
import type { ClassDef, ClassId } from "./types";
import { damp } from "./util";

export const VIEW = {
  lobby: { d: 7.6, x: 0, y: 0.95, at: 1.24, z: 0 },
  narrow: { d: 8.1, x: 0, y: 1, at: 0.2, z: 0 },
  start: { d: 4.1, x: 0, y: 1, at: 0.98, z: 0 },
  close: { d: 7.6, x: 0, y: 0.9, at: 0.7, z: 0 },
};

export type View = { d: number; x: number; y: number; at: number; z: number };

export type Act = "wait" | "draw" | "in" | "ready" | "back" | "sheathe";

export type Cast = {
  def: ClassDef;
  model?: string;
  rig?: Rig;
  loading?: string;
  act: Act;
};

const STEPS = { x: 0, z: 1, turn: 0, look: 0 };
const CLOSE = 0.06;

export const standOf = (id: ClassId) => LOBBY.stand[id];
export const frontOf = (id: ClassId) => LOBBY.front[id];

export function face(rig: Rig, dx: number, dz: number) {
  if (dx || dz) rig.root.rotation.y = Math.atan2(dx, dz) + LOBBY.face;
  else rig.root.rotation.y = LOBBY.face;
}

export function park(rig: Rig, at: readonly [number, number, number]) {
  rig.root.position.set(at[0], at[1], at[2]);
  face(rig, 0, 1);
}

function walk(rig: Rig, at: readonly [number, number, number], dt: number) {
  const dx = at[0] - rig.root.position.x,
    dz = at[2] - rig.root.position.z,
    dist = Math.hypot(dx, dz);
  face(rig, dx, dz);
  if (dist <= CLOSE) {
    park(rig, at);
    rig.update(dt, 0, 0, STEPS);
    return true;
  }
  const step = Math.min(dist, LOBBY.walk * dt);
  rig.root.position.x += (dx / dist) * step;
  rig.root.position.z += (dz / dist) * step;
  rig.update(dt, LOBBY.walk, 0, STEPS);
  return false;
}

export function draw(slot: Cast) {
  const rig = slot.rig;
  if (!rig) return;
  slot.act = "draw";
  rig.sheathed = false;
  if (rig.hasClip("IdleDraw"))
    rig.skill("IdleDraw", slot.def.draw ?? LOBBY_START.draw);
  else slot.act = "in";
}

export function retreat(slot: Cast) {
  if (!slot.rig) return;
  slot.act = "back";
  slot.rig.stop();
}

export function tickCast(slot: Cast, id: ClassId, dt: number) {
  const rig = slot.rig;
  if (!rig?.root.visible) return;
  if (slot.act === "wait") {
    park(rig, standOf(id));
    rig.sheathed = rig.hasClip("IdleUnarmed");
    rig.update(dt, 0, 0, STEPS);
  } else if (slot.act === "draw") {
    face(rig, 0, 1);
    rig.update(dt, 0, 0, STEPS);
    if (!rig.playing) slot.act = "in";
  } else if (slot.act === "in") {
    rig.sheathed = false;
    if (walk(rig, frontOf(id), dt)) slot.act = "ready";
    if (Math.random() < 0.02)
      console.log("in", id, dt, rig.root.position.z, frontOf(id), LOBBY.walk);
  } else if (slot.act === "ready") {
    park(rig, frontOf(id));
    rig.sheathed = false;
    rig.update(dt, 0, 0, STEPS);
  } else if (slot.act === "back") {
    if (walk(rig, standOf(id), dt)) {
      slot.act = "sheathe";
      rig.sheathed = true;
      if (rig.hasClip("IdleSheathe")) rig.skill("IdleSheathe", LOBBY.sheathe);
      else slot.act = "wait";
    }
  } else {
    park(rig, standOf(id));
    rig.update(dt, 0, 0, STEPS);
    if (!rig.playing) slot.act = "wait";
  }
}

export function pickHero(
  camera: THREE.PerspectiveCamera,
  roots: THREE.Group[],
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement,
) {
  const box = canvas.getBoundingClientRect(),
    pointer = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    ),
    ray = new THREE.Raycaster();
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(roots, true)[0];
  let o: THREE.Object3D | null | undefined = hit?.object;
  while (o && !o.userData.classId) o = o.parent;
  return (o?.userData.classId as ClassId | undefined) ?? null;
}

export function stepView(
  camera: THREE.PerspectiveCamera,
  view: View,
  time: number,
  dt: number,
  aspect: number,
  starting: boolean,
  focus?: { x: number; z: number; at: number } | null,
) {
  const close = !starting && !!focus;
  const to = starting
    ? VIEW.start
    : close
      ? VIEW.close
      : aspect < 1
        ? VIEW.narrow
        : VIEW.lobby;
  view.d = damp(view.d, to.d, 2, dt);
  view.x = damp(view.x, close ? focus!.x : to.x, 2, dt);
  view.y = damp(view.y, to.y, 2, dt);
  view.at = damp(view.at, close ? focus!.at : to.at, 2, dt);
  view.z = damp(view.z, close ? focus!.z : to.z, 2, dt);
  camera.position.set(
    view.x + Math.sin(time * 0.22) * 0.12,
    view.y + Math.sin(time * 0.31) * 0.03,
    view.d,
  );
  camera.aspect = aspect;
  camera.lookAt(view.x, view.at, view.z);
  camera.updateProjectionMatrix();
}

export function stepLobby(
  stage: {
    starting: boolean;
    rig?: Rig;
    chosen: ClassId | null;
    cast: Map<ClassId, Cast>;
    camera: THREE.PerspectiveCamera;
    view: View;
    lobby: Lobby;
    onArmed: (() => void) | null;
  },
  dt: number,
  aspect: number,
  time: number,
  armed: () => void,
) {
  time += dt;
  if (stage.starting) {
    const rig = stage.rig;
    if (rig) {
      rig.root.rotation.y = LOBBY.face;
      rig.update(dt, 0);
      if (stage.onArmed && !rig.playing) armed();
    }
  } else {
    for (const [id, slot] of stage.cast) tickCast(slot, id, dt);
  }
  const held =
    !stage.starting && stage.chosen
      ? stage.cast.get(stage.chosen)?.rig
      : undefined;
  const p = held?.root.position;
  const focus =
    p && stage.chosen ? { x: p.x, z: p.z, at: LOBBY.look[stage.chosen] } : null;
  stepView(stage.camera, stage.view, time, dt, aspect, stage.starting, focus);
  stage.lobby.update(dt, stage.camera.position);
  return time;
}
