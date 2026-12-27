import { ARENAS } from "../arenas";
import { hud } from "../store";
import type { GameHost } from "./host";
import { WAVES } from "./defs-1";
import { debugMode, loadFoes, orbiting } from "./fn-1";
import { endGuard, endSniper, endWard } from "./fn-8";
import { enterLab, lockPointer } from "./fn-27";
import { maxHp } from "./fn-3";

export function enter(self: GameHost) {
  const s = hud.get();
  if (!self.world || !self.hero) return toSelect(self);
  self.power = 1 + s.level * 0.28;
  self.heroPos.set(0, 0, -9);
  self.yaw = self.camYaw = self.anchor = 0;
  self.camPitch = self.tilt = 0.1;
  self.camAt.copy(self.heroPos).setY(1.3);
  self.camPos.set(0, 5, -18);
  self.stage.rest();
  self.waveDelay = 0.9;
  self.ended = false;
  const a = ARENAS[s.arena];
  if (self.practice) {
    self.heroPos.set(0, 0, 0);
    self.camAt.set(0, 1.3, 0);
    self.orb.at.set(0, 1, 0);
    self.orb.pan.set(0, 0, 0);
    self.orb.yaw = 0.7;
    self.orb.pitch = 0.22;
    self.orb.dist = 4.5;
    self.orb.view = 3;
    self.orb.drag = "look";
    self.paceWas = 1;
    hud.set({
      phase: "play",
      wave: 0,
      waves: 0,
      banner: null,
      boss: null,
      pace: 1,
      notice: {
        id: ++self.ids,
        text: "Skill preview",
        sub: hud.get().touch
          ? "Drag to look around · View, speed and Freeze at the top"
          : "Drag to orbit · Right-drag to pan · T slow / stop · F freeze · V views",
      },
    });
    return;
  }
  hud.set({
    phase: "play",
    wave: 0,
    waves: debugMode(self) ? 0 : WAVES.length,
    banner: null,
    boss: null,
    notice: debugMode(self)
      ? {
          id: ++self.ids,
          text: "Debug mode",
          sub: hud.get().touch
            ? "Drag to turn him · no health lost"
            : "Drag to turn him · Right-drag to look around him · Shift-drag to pan · V views",
        }
      : { id: ++self.ids, text: a.name, sub: a.sub },
  });
  if (debugMode(self)) enterLab(self);
  else lockPointer(self);
  void loadFoes(self, ["brute", "boss"]); // the big ones, in the background while the goblins are fought; ready long before wave 3
}

export function toSelect(self: GameHost) {
  clearRun(self);
  self.practice = false;
  self.debugTools.end();
  hud.set({ practice: false, debug: false });
  self.stage.rest();
  document.exitPointerLock?.();
  hud.set({
    phase: "select",
    paused: false,
    boss: null,
    banner: null,
    notice: null,
  });
}

export function setPaused(self: GameHost, p: boolean) {
  if (hud.get().phase !== "play") return;
  hud.set({ paused: p });
  self.keys.clear();
  self.mouse = false;
  self.stick = null;
  if (p) document.exitPointerLock?.();
  else if (!orbiting(self)) lockPointer(self);
}

export function clearRun(self: GameHost) {
  self.carried.release();
  for (const f of self.foes) {
    f.rig.root.removeFromParent();
    f.rig.dispose();
  }
  for (const s of self.shots) s.mesh.removeFromParent();
  self.spawnRun++;
  self.waiting = 0;
  self.foes = [];
  self.shots = [];
  self.tasks = [];
  self.timers = [];
  self.pops = [];
  self.fx.clear();
  self.hp = maxHp(self);
  self.vy = 0;
  self.busy =
    self.safe =
    self.combo =
    self.comboT =
    self.chain =
    self.kills =
    self.damage =
    self.best =
    self.time =
    self.dodgeCd =
    self.attackLock =
      0;
  self.gauge = 55;
  self.cds = self.def.skills.map(() => 0);
  hud.set({ page: 0 });
  self.knock.set(0, 0, 0);
  self.rooted = self.airCast = self.queued = false;
  // a move cut off by the end of the last run
  self.castId = self.swingId = 0;
  self.bow = self.dodged = self.leap = null;
  self.snipe = null;
  self.snipeAim = null;
  self.onInterrupt = [];
  self.clocks = [];
  self.due = [];
  self.move = self.rise = self.go = self.landing = null;
  endWard(self);
  endGuard(self);
  endSniper(self);
  self.hitsTaken = [];
  self.wave = -1;
  self.stop = self.trauma = self.cut = self.dim = self.dimT = self.wide = 0;
  self.shot = null;
  self.slow = 1;
  self.slowT = 0;
}
