import {
  AERIAL_STEP,
  AIR_SNIPE,
  ARCHER_MOVES,
  BOW,
  DODGE_SHOT,
  HANDSPRING,
  KICKS,
  SALTO,
} from "@/constants";
import { sfx } from "../../audio";
import { debug } from "../../debug-store";
import { tempo } from "../../debug";
import { cueHit } from "../../hits";
import { behind, dodgeShot } from "../archer/dodge-shot";
import { askAerialStep } from "../archer/aerial-step";
import { airSnipe } from "../archer/air-snipe";
import { looseArrow } from "../archer/arrows";
import { handspring } from "../archer/handspring";
import { CHAIN } from "../cleric/chain";
import { kick } from "../cleric/kicks";
import { endGuard, endSniper, endWard } from "../combat/buffs";
import { scheduleHits } from "../combat/hits";
import { held } from "../combat/targets";
import { SEEK } from "../constants";
import { simulate } from "../core/simulate";
import { after, as, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { attackNow } from "./attack";
import { castNow } from "./cast";
import { dodge } from "./dodge";
import { jump, salto } from "./jump";
import { toggleSheathe } from "./sheathe";
import type { Origin } from "../types";
import { baseClip, skillMove } from "../../rhythm";
import { clamp } from "../../util";

export function may(self: GameHost, key: string | null) {
  const { only } = self.debugTools;
  if (only && only !== key) return false;
  self.debugTools.stop();
  return true;
}

export function doMove(self: GameHost, key: string) {
  const hero = self.hero!,
    { skills } = self.def,
    hit = CHAIN.findIndex((a) => hero.clipOf(a) === key),
    slot = skills.findIndex((s) => skillMove(s) === key);
  if (hit >= 0) {
    self.chain = hit;
    self.chainT = 1;
    attackNow(self);
  } else if (slot >= 0) {
    self.cds[slot] = 0;
    castNow(self, slot, "");
  } else if (key === "Dodge") {
    self.dodgeCd = 0;
    dodge(self);
  } else if (key === DODGE_SHOT.clip)
    dodgeShot(self, {
      to: behind(self),
      left: 0,
      shot: true,
    });
  else if (key === HANDSPRING.clip) handspring(self);
  else if (key === AIR_SNIPE.clip) airSnipe(self);
  else if (key === SALTO.clip) salto(self, null, self.yaw + Math.PI / 2);
  else if (key === AERIAL_STEP.clip && askAerialStep(self))
    return; // with no foe in the air to tread, the clip alone, below
  else if (KICKS.each.some((k) => k.clip === key))
    kick(
      self,
      KICKS.each.findIndex((k) => k.clip === key),
    );
  else if (key === "Jump") jump(self);
  else if (key === "IdleSheathe" || key === "IdleDraw") {
    self.sheathed = hero.sheathed = key === "IdleDraw";
    toggleSheathe(self);
  } else if (!hero.playing) {
    const clip = baseClip(key),
      len = debug.get().lengths[clip] ?? 1;
    hero.skill(clip, len, key);
    self.landing = null;
    as(self, { owner: 0, clock: startClock(self, key, len) }, () => {
      scheduleHits(self, key, len);
      // the game lays her plain shot over her legs; here it plays whole, and lets its arrow go
      if (key === ARCHER_MOVES.shot)
        after(self, len * BOW.loose, () =>
          looseArrow(self, cueHit(key, "arrow")),
        );
    });
  }
}

export function perform(self: GameHost, key: string) {
  const skill = self.def.skills.find((s) => skillMove(s) === key);
  if (skill?.steps.some((s) => s.kind === "ward")) endWard(self); // it comes up anew
  clearMove(self);
  if (self.strayed) self.home.copy(self.heroPos);
  self.strayed = false;
  self.heroPos.copy(self.home);
  self.camAt.set(self.home.x, self.camAt.y, self.home.z); // he aims along the view
  self.yaw = self.anchor = self.camYaw;
  for (const f of self.foes) if (f.still) f.stand();
  doMove(self, key);
}

export function settled(self: GameHost) {
  return (
    self.busy <= 0 &&
    !self.bow &&
    !self.rooted &&
    !self.sniper &&
    self.guardT <= 0 &&
    !self.hero!.playing &&
    self.heroPos.y <= 0 &&
    held(self) === null &&
    !self.tasks.some((t) => t.clock || t.owner)
  );
}

export function clearMove(self: GameHost) {
  if (!self.hero) return;
  for (const f of self.onInterrupt) f();
  self.onInterrupt = [];
  const other = (t: Origin) => !t.clock && !t.owner;
  self.timers = self.timers.filter(other);
  self.tasks = self.tasks.filter(other);
  self.clocks = [];
  self.due = [];
  self.go = null;
  self.carried.release();
  self.move = self.rise = null;
  self.shots = self.shots.filter((s) => {
    if (!s.hostile) s.mesh.removeFromParent();
    return s.hostile;
  });
  self.castId = self.swingId = 0;
  self.bow = self.dodged = self.leap = null;
  self.snipe = null;
  self.snipeAim = null;
  endGuard(self);
  endSniper(self);
  self.rooted = self.airCast = self.queued = false;
  self.busy = self.safe = self.attackLock = self.chainT = 0;
  self.kickT = self.kickAsk = 0;
  self.vy = self.heroPos.y = 0;
  self.knock.set(0, 0, 0);
  self.hero.stop();
  self.fx.clear(self.wardSign?.live); // the ward outlasts the move
  self.debugTools.xray.clear();
}

export function seek(
  self: GameHost,
  key: string,
  frac: number,
  afresh = false,
) {
  const hero = self.hero!,
    muted = sfx.muted,
    to = Math.min(frac, 0.999), // at 1 the clip has ended
    on = () => (hero.moveKey ?? hero.currentClip) === key;
  self.quiet = sfx.muted = true;
  try {
    if (afresh || !on() || hero.currentAt > to + 1e-4) {
      perform(self, key);
      simulate(self, 1e-4);
    }
    for (let i = 0; i < SEEK.max && !settled(self); i++) {
      if (on() && hero.currentAt >= to - 1e-4) break;
      const step = SEEK.step / tempo.rate(key, hero.currentAt);
      simulate(self, clamp(hero.secondsTo(to) ?? step, 1e-4, step));
    }
  } finally {
    self.quiet = false;
    for (const f of self.foes) f.rig.root.position.copy(f.pos); // carried or pushed on the way here
    sfx.muted = muted;
    self.post.calm();
  }
}
