import { AIR_SNIPE, ARCHER_MOVES, WHIRL_DASH } from "@/constants";
import { sfx } from "../../audio";
import { Foe } from "../../foe";
import { cueHit } from "../../hits";
import { arrowShot, bowPoint } from "./arrows";
import { handspring } from "./handspring";
import { airSnipeHeight } from "./heights";
import { interrupt } from "../combat/interrupt";
import { LOOK } from "../constants";
import { lookAtFoe, takeAim } from "../core/aim";
import { followView } from "../core/camera";
import { airMoving, frozen, heroAlive, soaring } from "../core/state";
import { as, run, shake, startClock } from "../core/timing";
import type { GameHost } from "../host";
import { cast } from "../moves/cast";
import { hud } from "../../store";
import { clamp, forward } from "../../util";

export function askSnipe(self: GameHost) {
  // up in a handspring or an air move, the page picks as after a dodge: the Whirl Dash on its own page (nothing while it
  // cools), else the Air Snipe. While the Snipe is still aiming, the click is its own
  if (
    !self.snipeAim &&
    !frozen(self) &&
    (airMoving(self) || (self.castId === self.springId && soaring(self)))
  ) {
    const dash = dashSlot(self);
    if (dash >= 0) cast(self, dash);
    else if (
      self.castId !== self.snipeId &&
      self.hero!.hasClip(AIR_SNIPE.clip)
    ) {
      interrupt(self);
      self.rise = null;
      airSnipe(self);
    }
    return true;
  }
  if (!self.snipe || self.debugTools.only) return false;
  self.snipe.asked = true;
  self.snipe.spring = false;
  return true;
}

/** The Whirl Dash's place on the bar when the page shown has it, else -1. */
function dashSlot(self: GameHost) {
  const slot = self.def.skills.findIndex((k) => k.anim === WHIRL_DASH.clip);
  return self.def.skills[slot]?.row === hud.get().page ? slot : -1;
}

export function stepSnipe(self: GameHost, dt: number) {
  const s = self.snipe;
  if (!s) return;
  s.left -= dt;
  if (!heroAlive(self) || self.ended || self.guardT > 0 || self.rooted)
    self.snipe = null;
  else if (
    (s.asked || s.spring) &&
    // on the floor once the dodge lets her go; an air dodge gives way to the snipe at once
    ((self.busy <= 0 && self.heroPos.y <= 0.01) ||
      (!s.spring && self.heroPos.y > 0.01 && !self.airCast)) &&
    self.leap?.next == null // a salto asked for goes first
  )
    if (s.spring) handspring(self, true);
    else afterDodge(self);
  else if (!s.asked && !s.spring && s.left <= 0) self.snipe = null;
}

export function afterDodge(self: GameHost) {
  const slot = dashSlot(self);
  if (slot < 0) return airSnipe(self);
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  cast(self, slot);
}

export function airSnipe(self: GameHost) {
  const hero = self.hero!,
    { clip, dur, frames, off, top, shift, loose, speed, size, life, level } =
      AIR_SNIPE,
    H = self.heroPos,
    from = H.y, // above the floor: cut into a handspring
    skipped = from > 0.01 ? (off / frames) * dur : 0, // so her crouch is left out
    way = self.snipe?.way ?? self.yaw; // the spins carry her on the way she dodged
  self.snipe = self.leap = self.dodged = self.bow = null;
  self.queued = false;
  followView(self);
  // she turns to the nearest foe, and the crosshair goes onto it
  let foe: Foe | null = null,
    near = Infinity;
  for (const f of self.foes) {
    const d = Math.hypot(f.pos.x - H.x, f.pos.z - H.z);
    if (f.alive && d < near) [foe, near] = [f, d];
  }
  if (foe && !self.debugTools.lab)
    self.camYaw = Math.atan2(foe.pos.x - H.x, foe.pos.z - H.z);
  self.yaw = self.anchor = self.camYaw;
  self.snipeAim = { foe, fire: false };
  hero.stop();
  hero.skill(clip, dur);
  if (skipped) hero.scrub(off / frames);
  self.busy = self.attackLock = dur - 0.05 - skipped; // nothing of hers cuts the clip before she is done
  self.swingId = 0;
  const id = ++self.ids;
  self.castId = self.airId = self.snipeId = id;
  self.onInterrupt = [];
  self.rooted = self.airCast = true;
  self.vy = 0;
  sfx.dodge();
  self.fx.puff(H, 8, 1.5);
  let shot = false,
    gone = 0; // how much of the way the saltos have carried her
  as(self, { owner: id, clock: startClock(self, clip, dur) }, () => {
    run(
      self,
      dur - 0.05,
      () => {
        // the clip's own frame; with the clip gone it counts as over, or she would be carried back
        let f = hero.moveKey === clip ? hero.currentAt * frames : frames;
        // a click while she hangs: on to the release, and she starts down at once
        if (self.snipeAim?.fire && f < top) self.snipeAim.fire = false;
        if (self.snipeAim?.fire && f < loose) {
          const skipped = ((loose - f) / frames) * dur;
          hero.scrub(loose / frames);
          task.t += skipped;
          self.busy -= skipped;
          self.attackLock -= skipped;
          f = loose;
        }
        H.y = airSnipeHeight(f, from);
        const spun = clamp((f - off) / (top - off));
        if (spun > gone) {
          H.addScaledVector(forward(way, shift), spun - gone);
          gone = spun; // only ever onward
        }
        if (shot) return;
        const on = self.snipeAim?.foe;
        if (on?.alive) lookAtFoe(self, on);
        takeAim(self); // she faces whatever the crosshair is on
        if (f < loose) return;
        shot = true;
        self.snipeAim = null;
        self.tilt = Math.min(self.tilt, LOOK.down);
        const p = bowPoint(self),
          vel = self.aimed.clone().sub(p).setLength(speed),
          t = self.def.tint;
        sfx.shot();
        self.fx.flash(p, t, 1.6);
        shake(self, 0.12);
        arrowShot(self, cueHit(ARCHER_MOVES.airSnipe, "arrow"), {
          pos: p,
          vel,
          size,
          life,
          level,
          pierce: true,
          trail: 4,
        });
      },
      () => {
        H.y = 0;
        self.airCast = self.rooted = false;
        self.castId = 0;
        self.fx.puff(H, 6, 1.2);
      },
    );
    const task = self.tasks[self.tasks.length - 1];
    task.t += skipped;
  });
}
