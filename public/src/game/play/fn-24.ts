import type { GameHost } from "./host";
import { HP_REGEN } from "./defs-1";
import { stepBow, stepDodged } from "./fn-11";
import { as, heroAlive, hpMul, maxHp } from "./fn-3";
import { attack, shooting } from "./fn-10";
import { endGuard, endSniper, endWard } from "./fn-8";
import { debugMode } from "./fn-1";
import { held } from "./fn-6";
import { stepLeap } from "./fn-18";
import { stepSnipe } from "./fn-17";
import { stepHero } from "./fn-24b";
import { stepKicks } from "./kicks";

export function simulate(self: GameHost, dt: number) {
  self.time += self.ended ? 0 : dt;
  self.clocks = self.clocks.filter((c) => c.advance(dt));
  const move = self.move?.passed(dt) ?? dt, // the time of the move under way
    began = self.move;
  for (let i = self.timers.length - 1; i >= 0; i--) {
    const t = self.timers[i];
    t.t -= t.clock?.passed(dt) ?? dt;
    if (t.t <= 1e-6) {
      self.timers.splice(i, 1);
      as(self, t, t.fn);
    }
  }
  for (const t of [...self.tasks]) {
    if (!self.tasks.includes(t)) continue;
    const left = t.dur - t.t,
      step = t.clock?.passed(dt) ?? dt,
      d = Math.min(step, left);
    t.t += step;
    as(self, t, () => t.fn(Math.min(1, t.t / t.dur), d));
    if (t.t >= t.dur) {
      const i = self.tasks.indexOf(t);
      if (i >= 0) self.tasks.splice(i, 1);
      if (t.end) as(self, t, t.end);
    }
  }
  self.busy -= move;
  if (self.busy <= 0) self.swingId = 0;
  self.safe -= move;
  self.parryCd -= dt;
  if (self.parries && !self.debugTools.lab && (self.wardT -= dt) <= 0)
    endWard(self);
  if (self.guardT > 0) {
    self.guardT -= dt;
    if (self.guardT <= 0) endGuard(self);
  }
  self.chainT -= move;
  stepKicks(self, dt, move);
  self.dodgeCd -= dt;
  self.attackLock -= move;
  self.cut -= dt;
  self.dimT = Math.max(0, self.dimT - dt);
  self.comboT -= dt;
  if (self.comboT <= 0) self.combo = 0;
  for (let i = 0; i < self.cds.length; i++)
    self.cds[i] = Math.max(0, self.cds[i] - dt);
  if (heroAlive(self))
    self.hp = Math.min(maxHp(self), self.hp + dt * HP_REGEN * hpMul(self));
  if (self.practice || debugMode(self)) {
    self.cds.fill(0);
    self.hp = maxHp(self);
    if (self.cut <= 0 && !self.rooted) self.gauge = 100;
  } // try anything, again and again
  if (!self.quiet) self.debugTools.step(dt);

  if (self.ended) endSniper(self);
  stepBow(self, dt);
  stepDodged(self, dt);
  stepSnipe(self, dt);
  stepLeap(self, dt);
  if (
    (self.mouse || self.keys.has("KeyJ") || self.queued) &&
    !self.sniper && // her Sniper Stand draws and looses by itself (stepSniperShot)
    self.busy <= 0 && // as attackNow asks, or the click would be spent on nothing
    !shooting(self)
  ) {
    self.queued = false;
    attack(self);
  }
  // Walking, the hero faces the view and steps from there. Standing, the view may swing to the limit before the hero turns with it.
  const heldNow =
    self.busy <= 0 &&
    heroAlive(self) &&
    !self.rooted &&
    !self.sniper &&
    !self.ended &&
    !(self.stepTop && self.heroPos.y > 0.01) // up off a foe she only goes up
      ? held(self)
      : null;
  stepHero(self, dt, move, began, heldNow);
}
