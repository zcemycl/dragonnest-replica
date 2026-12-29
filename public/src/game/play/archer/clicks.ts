import { AIR_RAIN, EAGLE_DIVE } from "@/constants";
import { airMoving, soaring } from "../core/state";
import type { GameHost } from "../host";
import { cast } from "../moves/cast";
import { hud } from "../../store";

export function diveOnClick(self: GameHost) {
  const up = self.hero?.clipName === "Jump" || soaring(self) || airMoving(self);
  if (!up || self.heroPos.y <= 0.01) return false;
  const slot = self.def.skills.findIndex((s) => s.anim === EAGLE_DIVE.clip),
    skill = self.def.skills[slot];
  if (!skill || skill.row !== hud.get().page || self.cds[slot] > 0)
    return false;
  self.bow = null;
  self.queued = false;
  cast(self, slot);
  return true;
}

export function rainOnDoubleClick(self: GameHost) {
  const airborne =
    self.hero?.clipName === "Jump" ||
    self.hero?.playing === "dodge" ||
    airMoving(self) ||
    soaring(self);
  if (!airborne || self.heroPos.y <= 0.01) return false;
  const slot = self.def.skills.findIndex((s) => s.anim === AIR_RAIN.clip),
    now = performance.now();
  if (slot < 0 || self.cds[slot] > 0) return false;
  if (now - self.airClick > AIR_RAIN.double * 1000) {
    self.airClick = now; // the first still shoots
    return false;
  }
  self.airClick = 0;
  self.dodged = null; // the first click's Dodge Shot is dropped for the Rain
  cast(self, slot);
  return true;
}
