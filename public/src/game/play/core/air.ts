import type { GameHost } from "../host";

/** A move takes him off the floor: its own code holds his height until it sets him down. */
export function takeOff(self: GameHost) {
  self.airCast = true;
  self.vy = 0;
}

export function touchDown(self: GameHost) {
  self.heroPos.y = 0;
  self.vy = 0;
  self.airCast = false;
}
