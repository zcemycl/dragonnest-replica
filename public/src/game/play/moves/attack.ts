import { BOW } from "@/constants";
import { drawBow } from "../archer/bow";
import { diveOnClick, rainOnDoubleClick } from "../archer/clicks";
import { chainAttack } from "../cleric/chain";
import { frozen, heroAlive } from "../core/state";
import type { GameHost } from "../host";
import { doMove } from "./debug";
import { clamp } from "../../util";

export function attack(self: GameHost) {
  const { only } = self.debugTools;
  if (only && !self.sniper) doMove(self, only);
  else attackNow(self);
}

export function press(self: GameHost) {
  if (self.snipeAim) {
    self.snipeAim.fire = true; // the Air Snipe's arrow, before its time is up
    return;
  }
  if (diveOnClick(self) || rainOnDoubleClick(self)) return;
  if (self.dodged && !self.debugTools.only) {
    self.dodged.shot = true;
    return;
  }
  const now = performance.now(),
    gap = (now - self.click.at) / 1000;
  self.click.at = now;
  self.click.pace =
    gap < BOW.shot
      ? clamp((BOW.shot / gap) * 1.15, BOW.pace, BOW.fastest) // a little ahead of the clicks, so none is lost
      : BOW.pace;
  self.queued = true;
}

export function attackNow(self: GameHost) {
  if (
    frozen(self) ||
    self.busy > 0 ||
    !heroAlive(self) ||
    self.ended ||
    self.guardT > 0
  )
    return;
  if (self.sniper?.left === 0) return; // the last shot is still under way
  if (self.def.weapon === "bow") return drawBow(self);
  chainAttack(self);
}
