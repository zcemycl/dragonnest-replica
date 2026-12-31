import { BAR, BAR_KEYS } from "@/constants";
import { sfx } from "../../audio";
import { barRows } from "../../classes";
import { TOUCH_STEP } from "../constants";
import { tiltView } from "./aim";
import { faceView, orbitBy, turnView } from "./camera";
import { nextPace, nextView, toggleFreeze } from "./lab";
import { lookBy } from "./scene";
import { frozen, orbiting, playing } from "./state";
import type { GameHost } from "../host";
import { press } from "../moves/attack";
import { cast } from "../moves/cast";
import { may } from "../moves/debug";
import { dodge } from "../moves/dodge";
import { jump } from "../moves/jump";
import { hud } from "../../store";

export function setStick(self: GameHost, x: number | null, z = 0) {
  self.stick = x === null || Math.hypot(x, z) < 0.25 ? null : { x, z };
}

export function touchLook(self: GameHost, dx: number, dy: number, now: number) {
  if (!playing(self)) return;
  if (self.scene) return lookBy(self, dx, dy, hud.get().mouse * TOUCH_STEP);
  if (orbiting(self)) {
    orbitBy(self, dx, dy);
    if (!self.practice) faceView(self);
    return;
  }
  turnView(self, -dx * hud.get().mouse * TOUCH_STEP);
  tiltView(self, dx, dy * 1.4, now);
}

export function setAttack(self: GameHost, on: boolean) {
  if (on && !playing(self)) return;
  self.mouse = on;
  if (on) press(self);
}

export function touchDodge(self: GameHost) {
  if (playing(self) && may(self, "Dodge")) dodge(self);
}

export function touchJump(self: GameHost) {
  if (playing(self) && may(self, "Jump")) jump(self);
}

export function holdSkill(self: GameHost, i: number, on: boolean) {
  const key = BAR_KEYS[i % BAR];
  if (!on) {
    self.keys.delete(key);
    return;
  }
  if (!playing(self) || frozen(self)) return;
  self.keys.add(key);
  cast(self, i);
}

export function touchView(self: GameHost) {
  if (self.practice) nextView(self);
}

export function touchPace(self: GameHost) {
  if (self.practice) nextPace(self);
}

export function touchFreeze(self: GameHost) {
  if (self.practice) toggleFreeze(self);
}

export function flipPage(self: GameHost) {
  const rows = barRows(self.def, BAR);
  if (rows.length < 2) return;
  hud.set({ page: (hud.get().page + 1) % rows.length });
  if (hud.get().phase !== "play") return;
  sfx.cast();
  self.fx.ring(self.heroPos, 1.6, self.def.tint, 0.3);
}
