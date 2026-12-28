import { barRows } from "../classes";
import { sfx } from "../audio";
import { hud, setMouse } from "../store";
import { clamp } from "../util";
import { BAR, BAR_KEYS } from "@/constants";
import type { GameHost } from "./host";
import { MOUSE_STEP, WALK_KEYS } from "./defs-2";
import { askSnipe, askSpin, dodge, toggleSheathe } from "./fn-17";
import { cast, flipPage, frozen, jump, tapWalk } from "./fn-19";
import { debugMode, orbiting } from "./fn-1";
import {
  faceView,
  lockPointer,
  nextPace,
  nextView,
  orbitBy,
  panBy,
  toggleFreeze,
} from "./fn-27";
import { held, turnView } from "./fn-6";
import { may } from "./fn-16";
import { press } from "./fn-10";
import { askKicks } from "./kicks";
import { setPaused } from "./fn-2";
import { tiltView } from "./fn-5";

export function listen(self: GameHost) {
  const on = <K extends keyof WindowEventMap>(
    t: EventTarget,
    e: K,
    f: (ev: WindowEventMap[K]) => void,
  ) => {
    t.addEventListener(e, f as EventListener);
    self.off.push(() => t.removeEventListener(e, f as EventListener));
  };
  const playing = () => hud.get().phase === "play" && !hud.get().paused;
  on(window, "resize", self.resize);
  on(window, "keydown", (e) => {
    if (hud.get().phase !== "play") return;
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!e.repeat) setPaused(self, !hud.get().paused);
      return;
    }
    // By printed character first, then by position, so brackets work on any keyboard layout.
    const faster =
        e.key === "]" || (e.key !== "[" && e.code === "BracketRight"),
      slower = e.key === "[" || (e.key !== "]" && e.code === "BracketLeft");
    if (faster || slower) {
      setMouse(hud.get().mouse + (faster ? 1 : -1));
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !playing()) return;
    if (
      [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Tab",
      ].includes(e.code)
    )
      e.preventDefault();
    self.keys.add(e.code);
    if (e.repeat) return;
    if (held(self) !== null) self.debugTools.resume();
    if (WALK_KEYS.includes(e.code)) tapWalk(self, e.code, e.timeStamp);
    if (e.code === "KeyJ") self.debugTools.stop();
    const slot = BAR_KEYS.indexOf(e.code);
    const skill = barRows(self.def, BAR)[hud.get().page]?.[slot];
    if (skill !== undefined) cast(self, skill);
    if (e.code === "KeyR") cast(self, "ult");
    if (e.code === "KeyZ" && !e.repeat) flipPage(self);
    if (
      (e.code === "ShiftLeft" || e.code === "ShiftRight") &&
      may(self, "Dodge")
    )
      dodge(self);
    if (orbiting(self) && e.code === "KeyV") nextView(self);
    if (self.practice && e.code === "KeyT") nextPace(self);
    if (self.practice && e.code === "KeyF") toggleFreeze(self);
    if (e.code === "Space" && may(self, "Jump")) jump(self);
    if (
      e.code === "Tab" &&
      may(self, self.sheathed ? "IdleDraw" : "IdleSheathe")
    )
      toggleSheathe(self);
    if (e.code === "Backquote") self.debugTools.togglePanel();
  });
  on(window, "keyup", (e) => {
    self.keys.delete(e.code);
  });
  on(window, "blur", () => {
    self.keys.clear();
    self.mouse = self.drag = false;
    self.stick = null;
  });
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
    if (!playing()) return;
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
    if (orbiting(self)) {
      if (
        self.drag &&
        e.button === 0 &&
        self.orb.drag !== "pan" &&
        self.orb.moved < 5 &&
        playing() &&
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
        playing() &&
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
      !playing() ||
      (document.pointerLockElement !== self.canvas && !self.drag)
    )
      return;
    const dx = clamp(e.movementX, -160, 160),
      dy = clamp(e.movementY, -160, 160);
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
    if (playing() && orbiting(self)) {
      self.orb.dist = clamp(
        self.orb.dist * Math.exp(e.deltaY * 0.0012),
        1.6,
        18,
      );
      return;
    }
    if (playing()) self.zoom = clamp(self.zoom + e.deltaY * 0.0006, 0.65, 1.6);
  });
  const lock = () => {
    const locked = document.pointerLockElement === self.canvas,
      was = hud.get().locked;
    hud.set({ locked });
    if (locked && self.debugTools.lab) document.exitPointerLock?.();
    if (!was || locked || !playing() || self.ended) return;
    if (debugMode(self)) self.debugTools.showPanel();
    else setPaused(self, true);
  };
  document.addEventListener("pointerlockchange", lock);
  self.off.push(() => document.removeEventListener("pointerlockchange", lock));
}
