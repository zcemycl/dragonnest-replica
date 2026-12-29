import { held } from "../combat/targets";
import { DRAW_TIME, SHEATHE_TIME } from "../constants";
import { heroAlive } from "../core/state";
import { startClock } from "../core/timing";
import type { GameHost } from "../host";

export function toggleSheathe(self: GameHost) {
  const hero = self.hero;
  if (
    !hero ||
    !hero.hasClip("IdleSheathe") ||
    !heroAlive(self) ||
    self.ended ||
    self.busy > 0 ||
    self.rooted ||
    !!self.sniper ||
    self.guardT > 0 ||
    hero.playing ||
    self.heroPos.y > 0 ||
    held(self) !== null
  )
    return;
  const away = !self.sheathed,
    dur = away ? SHEATHE_TIME : DRAW_TIME;
  self.sheathed = hero.sheathed = away;
  const key = away ? "IdleSheathe" : "IdleDraw";
  hero.skill(key, dur);
  startClock(self, key, dur);
  self.busy = dur;
}
