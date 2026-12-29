import { RISING_SPIN } from "@/constants";
import { shooting } from "../archer/bow";
import type { GameHost } from "../host";
import { hud } from "../../store";

export function debugMode(self: GameHost) {
  return self.debugTools.on;
}

export function orbiting(self: GameHost) {
  return self.practice || self.debugTools.lab;
}

export function soaring(self: GameHost) {
  return (
    self.castId !== 0 &&
    self.castId === self.soarId &&
    self.heroPos.y > RISING_SPIN.follow
  );
}

export function playing(_self: GameHost) {
  return hud.get().phase === "play" && !hud.get().paused;
}

export function frozen(self: GameHost) {
  return self.practice && self.pace === 0;
}

export function heroAlive(self: GameHost) {
  return self.hp > 0;
}

export function acting(self: GameHost) {
  return !!(self.castId || self.swingId || self.sniper) || shooting(self);
}

/** Up in one of her air moves. */
export function airMoving(self: GameHost) {
  return !!self.castId && self.castId === self.airId && self.heroPos.y > 0.01;
}

export function showering(self: GameHost) {
  return !!self.castId && self.castId === self.showerId;
}
