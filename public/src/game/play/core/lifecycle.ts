import * as THREE from "three";
import type { FightMode, RunMode } from "@/types";
import { ARENAS } from "../../arenas";
import { loadFoeSkins } from "../../assets";
import { arenaProps, loadProps } from "../../props";
import { sfx } from "../../audio";
import { classById, modelOf } from "../../classes";
import {
  type FoeKind,
  foeSpec,
  GOBLIN,
  GOBLIN_RELEASE,
  heroSpec,
  OX,
  PIG,
} from "../../models";
import { FOE_MODEL } from "../constants";
import { clearRun, enter } from "./run";
import { debugMode } from "./state";
import { maxHp } from "./waves";
import type { GameHost } from "../host";
import { Rig } from "../../rig";
import { loadCostume, loadSkin } from "../../skin";
import { hud } from "../../store";
import type { ClassId } from "../../types";
import { World } from "../../world";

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
    load: 0,
  });
  self.stage.setHero(self.def, modelOf(self.def, hud.get().costume));
  self.stage.start();
  sfx.ready();
  const run = ++self.runId,
    mark = (n: number) => {
      if (run === self.runId) hud.set({ load: n });
    };
  void (async () => {
    try {
      if (!practice) await loadFoeSkins((n) => mark(n * 0.45));
      // before build, which dresses the arena with whatever has loaded
      await loadProps(arenaProps(!!ARENAS[arena].village, fight === "abyss"));
      if (run !== self.runId) return;
      mark(practice ? 0.2 : 0.5);
      await Promise.race([
        build(self, arena),
        new Promise<void>((r) => setTimeout(r, 15000)),
      ]);
      mark(1);
    } catch (e) {
      console.error(e);
    }
    if (run === self.runId && hud.get().phase === "splash") enter(self);
  })();
}

export async function build(self: GameHost, arena: number) {
  const def = ARENAS[arena];
  const abyss = hud.get().fight === "abyss";
  if (self.world?.def !== def || self.world.abyss !== abyss) {
    self.world?.dispose();
    self.world = new World(def, abyss);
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
  self.debugTools.attach(self.hero, self.def.id);
  self.world.scene.add(self.hero.root, self.fx.root, self.debugTools.xray.root);
  self.fx.earth.set(def.ground[2]).lerp(new THREE.Color(def.rock[1]), 0.45);
  // Skill preview has no foes. Fight and debug wait for every kind, so the arena opens with them ready.
  if (!self.practice)
    await loadFoes(self, ["grunt", "thrower", "brute", "boss"]);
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
