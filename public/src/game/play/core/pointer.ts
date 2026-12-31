import { sfx } from "../../audio";
import { askSnipe } from "../archer/air-snipe";
import { askSpin } from "../archer/rising-spin";
import { askKicks } from "../cleric/kicks";
import { MOUSE_STEP } from "../constants";
import { tiltView } from "./aim";
import { faceView, orbitBy, panBy, turnView } from "./camera";
import type { Listen } from "./input";
import { lockPointer } from "./lab";
import { setPaused } from "./run";
import { lookBy } from "./scene";
import { debugMode, frozen, orbiting, playing } from "./state";
import type { GameHost } from "../host";
import { press } from "../moves/attack";
import { hud } from "../../store";
import { clamp } from "../../util";

export function listenPointer(self: GameHost, on: Listen) {
  on(self.canvas, "pointerdown", (e) => {
    if (hud.get().phase !== "select" || e.button !== 0) return;
    const id = self.stage.pick(e.clientX, e.clientY, self.canvas);
    if (!id) return;
    sfx.unlock();
    sfx.ui();
    hud.set({ classId: id, picked: true });
    self.game.choose(id);
  });
  on(self.canvas, "mousedown", (e) => {
    if (!playing(self)) return;
    if (self.scene) {
      if (hud.get().sceneMap) return; // the map's own (scene-map.ts)
      self.drag = true; // looks about where the pointer cannot be locked
      if (document.pointerLockElement !== self.canvas) lockPointer(self);
      return;
    }
    if (e.button === 2 && (askSpin(self) || askSnipe(self))) return;
    if (orbiting(self)) {
      self.drag = true;
      const right = e.button === 2;
      self.orb.drag =
        e.shiftKey || (right && self.practice)
          ? "pan"
          : right || self.practice
            ? "look"
            : "turn";
      self.orb.moved = 0;
      return;
    } // attacks on release, if it wasn't a drag
    const locked = document.pointerLockElement === self.canvas;
    if (!locked) lockPointer(self);
    if (e.button === 0) {
      self.debugTools.stop();
      self.mouse = true;
      press(self);
    }
    if (e.button === 2) {
      self.drag = true;
      self.debugTools.stop();
      askKicks(self);
    }
  });
  on(window, "mouseup", (e) => {
    if (self.scene) {
      self.drag = false;
      return;
    }
    if (orbiting(self)) {
      if (
        self.drag &&
        e.button === 0 &&
        self.orb.drag !== "pan" &&
        self.orb.moved < 5 &&
        playing(self) &&
        !frozen(self)
      ) {
        self.debugTools.stop();
        press(self);
      }
      // a right click that was no drag: the kicks
      if (
        self.drag &&
        e.button === 2 &&
        self.orb.moved < 5 &&
        playing(self) &&
        !frozen(self)
      ) {
        self.debugTools.stop();
        askKicks(self);
      }
      self.drag = false;
      return;
    }
    if (e.button === 0) self.mouse = false;
    if (e.button === 2) self.drag = false;
  });
  on(self.canvas, "contextmenu", (e) => e.preventDefault());
  on(window, "mousemove", (e) => {
    if (
      !playing(self) ||
      (document.pointerLockElement !== self.canvas && !self.drag)
    )
      return;
    const dx = clamp(e.movementX, -160, 160),
      dy = clamp(e.movementY, -160, 160);
    if (self.scene && hud.get().sceneMap) return;
    if (self.scene) return lookBy(self, dx, dy, hud.get().mouse * MOUSE_STEP);
    if (orbiting(self)) {
      if (self.orb.drag === "pan") panBy(self, dx, dy);
      else orbitBy(self, dx, dy);
      if (self.orb.drag === "turn" && dx) faceView(self);
      return;
    }
    turnView(self, -dx * hud.get().mouse * MOUSE_STEP);
    tiltView(self, dx, dy, e.timeStamp);
  });
  on(self.canvas, "wheel", (e) => {
    if (hud.get().sceneMap) return;
    if (playing(self) && orbiting(self)) {
      self.orb.dist = clamp(
        self.orb.dist * Math.exp(e.deltaY * 0.0012),
        1.6,
        18,
      );
      return;
    }
    if (playing(self))
      self.zoom = clamp(self.zoom + e.deltaY * 0.0006, 0.65, 1.6);
  });
  const lock = () => {
    const locked = document.pointerLockElement === self.canvas,
      was = hud.get().locked;
    hud.set({ locked });
    if (locked && self.debugTools.lab) document.exitPointerLock?.();
    if (!was || locked || !playing(self) || self.ended || hud.get().sceneMap)
      return;
    if (debugMode(self)) self.debugTools.showPanel();
    else setPaused(self, true);
  };
  document.addEventListener("pointerlockchange", lock);
  self.off.push(() => document.removeEventListener("pointerlockchange", lock));
}
