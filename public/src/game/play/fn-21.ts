import type { Skill, Step } from "../types";
import { hud } from "../store";
import { sfx } from "../audio";
import { forward } from "../util";
import type { GameHost } from "./host";
import { CUT_IN } from "./defs-2";
import { after, heroAlive, shake } from "./fn-3";
import { chest, run } from "./fn-5";
import { inside, landingSpot } from "./fn-6";
import { scheduleHits } from "./fn-4";
import { step } from "./steps";

export function castSteps(
  self: GameHost,
  slot: number | "ult",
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
  const ult = slot === "ult";
  if (channel)
    self.holdKey = holdKey; // the channel step itself lets him go
  else
    after(self, lead + lock, () => {
      if (self.castId === id) {
        self.rooted = false;
        self.castId = 0;
      }
    });
  if (!self.debugTools.looping)
    hud.set({
      banner: {
        id: ++self.ids,
        name: skill.name,
        ribbon: skill.ribbon,
        kind: skill.steps[0].kind,
        tint: skill.tint,
        awakening: ult,
      },
    });
  if (ult) {
    self.gauge = 0;
    self.cut = CUT_IN;
    self.shot = null;
    self.dimT = lead + lock;
    sfx.awaken();
    self.hero!.play("raise", CUT_IN + 0.1);
    self.post.kick(0.35, 0.7, skill.tint[1]);
    self.post.lines = 1.6;
    self.fx.light(
      forward(self.yaw + 0.5, 2).add(self.heroPos),
      0xffffff,
      26,
      CUT_IN * 1.8,
    );
    self.fx.decal("rune", self.heroPos, 3.4, skill.tint[1], CUT_IN + 0.8, 1.6);
    run(self, CUT_IN, () => {
      self.post.lines = 1;
      self.fx.gather(chest(self), skill.tint, 4, 4.5);
      self.fx.motes(self.heroPos, skill.tint, 2, 1.8, 5);
    });
    after(self, CUT_IN * 0.92, () => {
      self.fx.boom(self.heroPos, 3, skill.tint);
      self.post.kick(0.3, 0.6, skill.tint[0]);
      shake(self, 0.6);
      sfx.boom(1.4);
    });
  } else {
    self.cds[slot as number] = skill.cd;
    sfx.cast();
    if (!(skill.steps[0].kind === "charge" && skill.steps[0].dur)) {
      self.fx.flash(chest(self), skill.tint, 2.2);
      self.fx.ring(self.heroPos, 1.9, skill.tint, 0.35);
    }
  } // a shield rush saves its light for the smash
  // A channel's clip is paced by its step: the raise (to frame 7 of 27) fills the lead-in, then the step scrubs it.
  if (skill.anim && !ult) {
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
      () => heroAlive(self) && step(self, s, s.tint ?? skill.tint),
    );
  self.landing = landingOf(self, skill.steps[0]);
  if (key) scheduleHits(self, key, channel ? null : lead + lock);
}

export function landingOf(self: GameHost, { kind, r = 2, len = 8 }: Step) {
  if (kind === "cross") return landingSpot(self, [0, len]);
  if (kind !== "sanctum") return null;
  return inside(
    self,
    forward(self.yaw, r * 0.85)
      .add(self.heroPos)
      .setY(0),
  );
}
