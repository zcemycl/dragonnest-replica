import { foeSpec, type FoeKind } from "../models";
import { Foe } from "../foe";
import { hud } from "../store";
import { DODGE_SHOT, HANDSPRING, KICKS } from "@/constants";
import { tempo } from "../debug";
import { debug } from "../debug-store";
import { baseClip, skillMove } from "../rhythm";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { Origin } from "./defs-1";
import { SEEK } from "./defs-2";
import { as, hpMul, startClock } from "./fn-3";
import { attackActs } from "./fn-14";
import { attackNow } from "./fn-15";
import { behind, dodgeShot } from "./fn-11";
import { castNow } from "./fn-20";
import { debugMode, loadFoes } from "./fn-1";
import { dodge, toggleSheathe } from "./fn-17";
import { endGuard, endSniper, endWard } from "./fn-8";
import { held, inside } from "./fn-6";
import { jump } from "./fn-19";
import { scheduleHits } from "./fn-4";
import { simulate } from "./fn-24";
import { handspring } from "./handspring";
import { kick } from "./kicks";

export function dropDebugFoe(self: GameHost, kind: FoeKind, still: boolean) {
  if (!self.world) return;
  const world = self.world,
    put = () => {
      if (self.world !== world || !debugMode(self)) return;
      if (!self.specs.has(kind))
        self.specs.set(kind, foeSpec(kind, world.def.foe));
      const d = kind === "boss" ? 7 : kind === "brute" ? 4.5 : 3,
        side = (Math.random() - 0.5) * 1.6,
        p = self.heroPos
          .clone()
          .add(forward(self.yaw, d))
          .add(forward(self.yaw + Math.PI / 2, side));
      p.y = 0.1;
      inside(self, p);
      const f = new Foe(
        kind,
        self.specs.get(kind)!,
        p,
        self.power,
        hpMul(self),
      );
      f.immortal = true;
      f.still = still;
      f.yaw = Math.atan2(self.heroPos.x - p.x, self.heroPos.z - p.z);
      if (still) f.stand(p);
      self.foes.push(f);
      world.scene.add(f.rig.root);
    };
  if (self.specs.has(kind)) put();
  else void loadFoes(self, [kind]).then(put, put);
}

export function clearFoes(self: GameHost) {
  self.carried.release();
  for (const f of self.foes) {
    f.rig.root.removeFromParent();
    f.rig.dispose();
  }
  self.foes = [];
  hud.set({ boss: null });
}

export function may(self: GameHost, key: string | null) {
  const { only } = self.debugTools;
  if (only && only !== key) return false;
  self.debugTools.stop();
  return true;
}

export function doMove(self: GameHost, key: string) {
  const hero = self.hero!,
    { skills, awakening } = self.def,
    hit = attackActs(self).findIndex((a) => hero.clipOf(a) === key),
    slot = skills.findIndex((s) => skillMove(s) === key);
  if (hit >= 0) {
    self.chain = hit;
    self.chainT = 1;
    attackNow(self);
  } else if (slot >= 0) {
    self.cds[slot] = 0;
    castNow(self, slot, "");
  } else if (awakening && skillMove(awakening) === key) {
    self.gauge = 100;
    castNow(self, "ult", "");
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
    as(self, { owner: 0, clock: startClock(self, key, len) }, () =>
      scheduleHits(self, key, len),
    );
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
