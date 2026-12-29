import { GHOST, GHOST_TRAILS } from "@/constants";
import { clipFrames } from "../../debug";
import { within } from "../../iframes";
import type { GameHost } from "../host";
import { baseClip, skillMove } from "../../rhythm";
import type { Tint } from "../../types";

/** Leaves the afterimages GHOST_TRAILS gives the hero's current animation. */
export class GhostTrails {
  private key = "";
  private wait = 0;
  private at = 0;
  private due: { tint: Tint; life: number } | null = null;

  /** One copy of the pose the hero takes in this step: the next `step` leaves it, after the hero has moved. */
  snap(tint: Tint, life: number) {
    this.due = { tint, life };
  }

  step(self: GameHost, dt: number) {
    const hero = self.hero!;
    if (this.due) {
      self.fx.ghost(hero.root, this.due.tint, this.due.life);
      this.due = null;
    }
    const key = hero.moveKey ?? hero.currentClip,
      trail = GHOST_TRAILS[key] ?? GHOST_TRAILS[baseClip(key)];
    if (!trail || (hero.playing && hero.t >= hero.dur)) {
      this.key = "";
      return;
    }
    const at = hero.currentAt,
      again = trail.once && at < this.at; // the same animation begun anew
    this.at = at;
    if (again) this.key = "";
    if (
      (trail.air && self.heroPos.y <= 0) ||
      (trail.span && !within([trail.span], at * clipFrames(key)))
    ) {
      if (!trail.once) this.key = "";
      return;
    }
    if (key !== this.key) {
      this.key = key;
      this.wait = 0;
    } else if (trail.once) return;
    else this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = Math.max(0, this.wait + (trail.every ?? GHOST.every));
    const skill = self.def.skills.find((s) => skillMove(s) === key);
    self.fx.ghost(
      hero.root,
      trail.tint ?? skill?.tint ?? self.def.tint,
      trail.life ?? GHOST.life,
    );
  }
}
