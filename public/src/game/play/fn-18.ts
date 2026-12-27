import * as THREE from "three";
import { Foe } from "../foe";
import { hud } from "../store";
import { AIR_SNIPE } from "@/constants";
import { sfx } from "../audio";
import { clamp, forward } from "../util";
import type { GameHost } from "./host";
import { airSnipeHeight } from "./defs-1";
import { LOOK, ARROW_STAGGER } from "./defs-2";
import { as, heroAlive, shake, startClock } from "./fn-3";
import { chest, lookAtFoe, run, takeAim } from "./fn-5";
import { followView } from "./fn-27";
import { missile, shoot } from "./fn-10";
import { salto } from "./fn-19";

export function airSnipe(self: GameHost) {
  const hero = self.hero!,
    {
      clip,
      name,
      dur,
      frames,
      off,
      top,
      shift,
      loose,
      dmg,
      speed,
      size,
      life,
      level,
    } = AIR_SNIPE,
    H = self.heroPos,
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
  self.busy = self.attackLock = dur - 0.05; // nothing of hers cuts the clip before she is done
  self.swingId = 0;
  const id = ++self.ids;
  self.castId = id;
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
        H.y = airSnipeHeight(f);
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
        self.snipeFall = id;
        self.tilt = Math.min(self.tilt, LOOK.down);
        const p =
            hero.nodeWorld("Bow_Rest", new THREE.Vector3()) ??
            chest(self).add(forward(self.yaw, 0.7)),
          vel = self.aimed.clone().sub(p).setLength(speed),
          t = self.def.tint;
        sfx.shot();
        self.fx.flash(p, t, 1.6);
        shake(self, 0.12);
        shoot(self, {
          mesh: missile(self, "arrow", t, size),
          pos: p,
          vel,
          dmg,
          tint: t,
          life,
          level,
          throw: ARROW_STAGGER,
          power: 2,
          trail: 4,
          pierce: new Set(),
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
  });
  if (!self.debugTools.looping)
    hud.set({
      banner: {
        id: ++self.ids,
        name,
        ribbon: "Shot",
        kind: "rain",
        tint: self.def.tint,
        awakening: false,
      },
    });
}

export function stepLeap(self: GameHost, dt: number) {
  const l = self.leap;
  if (!l) return;
  l.left -= dt;
  if (
    !heroAlive(self) ||
    self.ended ||
    self.guardT > 0 ||
    self.rooted ||
    !!self.sniper ||
    self.airCast ||
    self.heroPos.y > 0.01
  )
    self.leap = null;
  else if (l.next !== null && self.busy <= 0) salto(self, l.run, l.next);
  else if (l.next === null && l.left <= 0) self.leap = null;
}
