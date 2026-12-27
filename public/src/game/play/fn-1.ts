import * as THREE from "three";
import type { ClassId } from "../types";
import { classById, modelOf } from "../classes";
import { ARENAS } from "../arenas";
import {
  GOBLIN,
  GOBLIN_RELEASE,
  OX,
  PIG,
  foeSpec,
  heroSpec,
  type FoeKind,
} from "../models";
import { Rig } from "../rig";
import { loadCostume, loadSkin } from "../skin";
import { World } from "../world";
import { hud } from "../store";
import { LOBBY_START } from "@/constants";
import type { FightMode, RunMode } from "@/types";
import { sfx } from "../audio";
import type { GameHost } from "./host";
import { FOE_MODEL } from "./defs-1";
import { clearRun, enter } from "./fn-2";
import { maxHp } from "./fn-3";

export function debugMode(self: GameHost) {
  return self.debugTools.on;
}

export function orbiting(self: GameHost) {
  return self.practice || self.debugTools.lab;
}

export function dispose(self: GameHost) {
  self.runId++;
  cancelAnimationFrame(self.raf);
  self.off.forEach((f) => f());
  self.world?.dispose();
  self.renderer.dispose();
}

export function preview(self: GameHost, id: ClassId) {
  const d = classById(id);
  self.stage.setHero(d, modelOf(d, hud.get().costume));
}

export function begin(
  self: GameHost,
  id: ClassId,
  arena: number,
  level: number,
  mode: RunMode = "fight",
  fight: FightMode = hud.get().fight,
) {
  const practice = mode === "practice";
  sfx.unlock();
  self.def = classById(id);
  arena = Math.max(0, Math.min(arena, ARENAS.length - 1));
  hud.set({ fight });
  clearRun(self);
  self.practice = practice;
  self.debugTools.on = mode === "debug";
  self.pace = 1;
  hud.set({
    phase: "splash",
    classId: id,
    arena,
    fight,
    hp: self.hp,
    maxHp: maxHp(self),
    level,
    paused: false,
    practice,
    pace: 1,
    debug: debugMode(self),
  });
  self.stage.setHero(self.def, modelOf(self.def, hud.get().costume));
  const armed = self.stage.start();
  sfx.awaken();
  // Build once his weapon is out (building stalls the picture), and stay until the arena's shaders have compiled.
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
    run = ++self.runId;
  const ready = armed
    .then(() =>
      run === self.runId
        ? Promise.race([build(self, arena), wait(15000)])
        : undefined,
    )
    .catch((e) => console.error(e));
  void Promise.all([ready, wait(LOBBY_START.hold * 1000)]).then(() => {
    if (run === self.runId && hud.get().phase === "splash") enter(self);
  });
}

export async function build(self: GameHost, arena: number) {
  const def = ARENAS[arena];
  if (self.world?.def !== def) {
    self.world?.dispose();
    self.world = new World(def);
    self.specs.clear();
  }
  if (self.hero) {
    self.hero.root.removeFromParent();
    self.hero.dispose();
  }
  const spec = heroSpec(self.def);
  const model = modelOf(self.def, hud.get().costume);
  if (model)
    spec.model = await loadCostume(model, self.def.model).catch((e) => {
      console.warn("hero model failed, using primitives", e);
      return undefined;
    });
  self.hero = new Rig(spec);
  self.sheathed = false;
  self.debugTools.attach(self.hero);
  self.world.scene.add(self.hero.root, self.fx.root, self.debugTools.xray.root);
  self.fx.earth.set(def.ground[2]).lerp(new THREE.Color(def.rock[1]), 0.45);
  // Only the small foes hold up the start (the first waves are all goblins); the pig and the ox load once the fight is on (enter).
  // The skill preview has no foes, so it waits for none.
  if (!self.practice) await loadFoes(self, ["grunt", "thrower"]);
  self.fx.camera = self.camera;
  self.camera.position.set(0, 3, -8);
  await self.renderer.compileAsync(self.world.scene, self.camera);
}

export function loadFoes(self: GameHost, kinds: FoeKind[]): Promise<void> {
  const world = self.world;
  return Promise.all(
    kinds.map(async (k) => {
      if (self.specs.has(k)) return;
      const url = FOE_MODEL[k],
        model = await loadSkin(url).catch((e) => {
          console.warn(url, "failed, using primitives", e);
          return undefined;
        });
      if (self.world !== world || !world || self.specs.has(k)) return; // the arena changed while it loaded
      const spec = foeSpec(k, world.def.foe);
      if (model && (k === "grunt" || k === "thrower"))
        Object.assign(spec, {
          model,
          skin: GOBLIN[k],
          riseTime: 0.95,
          release: k === "thrower" ? GOBLIN_RELEASE : undefined,
        });
      if (model && k === "brute")
        Object.assign(spec, { model, skin: PIG, riseTime: 1.3 });
      if (model && k === "boss") Object.assign(spec, { model, skin: OX });
      self.specs.set(k, spec);
    }),
  ).then(() => undefined);
}
