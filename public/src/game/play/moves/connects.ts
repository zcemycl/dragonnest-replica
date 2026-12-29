import { RISING_SPIN } from "@/constants";
import { aerialInPlay, canBeAerial } from "../../aerial";
import { skillMove } from "../../rhythm";
import type { Skill } from "../../types";
import { spinTarget } from "../archer/rising-spin";
import type { GameHost } from "../host";
import { STEPS } from "./skills";

/** Usable off the floor: as the skill's Aerial switch says, or for one without a switch, its steps. */
function airAttack(s: Skill) {
  const key = skillMove(s) ?? "";
  return canBeAerial(key)
    ? aerialInPlay(key)
    : s.steps.some((x) => STEPS[x.kind].air);
}
/** Off the floor, only an air attack. */
export const fitsHeight = (self: GameHost, s: Skill) =>
  self.heroPos.y <= 0.01 || airAttack(s);

/** Whether pressing the skill now would start it; the bar blacks out what would not. */
export function connects(self: GameHost, s: Skill) {
  if (s.anim === RISING_SPIN.clip && !spinTarget(self)) return false; // no foe to carry up
  return fitsHeight(self, s);
}
