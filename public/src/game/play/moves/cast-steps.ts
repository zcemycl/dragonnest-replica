import { sfx } from "../../audio";
import { scheduleHits } from "../combat/hits";
import { heroAlive } from "../core/state";
import { after, chest } from "../core/timing";
import type { GameHost } from "../host";
import { STEPS } from "./skills";
import type { Skill, Step } from "../../types";

export function castSteps(
  self: GameHost,
  slot: number,
  skill: Skill,
  {
    id,
    key,
    lead,
    lock,
    skip,
    holdKey,
    channel,
  }: {
    id: number;
    key: string;
    lead: number;
    lock: number;
    /** Seconds at the start of the clip that are left out. */
    skip: number;
    holdKey: string;
    channel?: Step;
  },
) {
  if (channel)
    self.holdKey = holdKey; // the channel step itself lets him go
  else
    after(self, lead + lock, () => {
      if (self.castId === id) {
        self.rooted = false;
        self.castId = 0;
      }
    });
  self.cds[slot] = skill.cd;
  sfx.cast();
  const first = skill.steps[0];
  if (!STEPS[first.kind].quiet) {
    self.fx.flash(chest(self), skill.tint, 2.2);
    self.fx.ring(self.heroPos, 1.9, skill.tint, 0.35);
  }
  // A channel's clip is paced by its step: the raise (to frame 7 of 27) fills the lead-in, then the step scrubs it.
  if (skill.anim) {
    self.hero!.skill(
      skill.anim,
      channel ? (lead + (channel.at ?? 0)) / (7 / 27) : lead + lock + skip,
      key,
    );
    if (skip) self.hero!.scrub(skip / (lead + lock + skip));
  }
  for (const s of skill.steps)
    after(
      self,
      lead + (s.at ?? 0),
      () => heroAlive(self) && STEPS[s.kind].run(self, s, skill.tint),
    );
  self.landing = STEPS[first.kind].landing?.(self, first) ?? null;
  if (key) scheduleHits(self, key, channel ? null : lead + lock);
}
