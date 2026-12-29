import { endSniper } from "./buffs";
import type { GameHost } from "../host";

export function interrupt(self: GameHost) {
  const id = self.castId || self.swingId;
  self.bow = self.dodged = self.leap = null;
  self.snipe = null;
  self.snipeAim = null;
  endSniper(self);
  if (!id) return;
  self.timers = self.timers.filter((t) => t.owner !== id);
  self.tasks = self.tasks.filter((t) => t.owner !== id);
  for (const f of self.onInterrupt) f();
  self.onInterrupt = [];
  self.castId = self.swingId = 0;
  self.hero?.stop(); // a skill's clip gives way to nothing else
  self.rooted = false;
  self.busy = 0;
  self.attackLock = 0;
  self.airCast = false;
  self.move = null;
  self.go = null;
  self.carried.release();
}
