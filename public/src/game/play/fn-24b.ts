import { BOW } from "@/constants";
import { clamp, dampAngle, forward, lerp, wrapAngle } from "../util";
import type { GameHost } from "./host";
import { WAVES } from "./defs-1";
import { LOOK, PACE, GUARD_PACE } from "./defs-2";
import { armsAt, stepSniperLook } from "./fn-11";
import { heroAlive, nextWave } from "./fn-3";
import { collide } from "./fn-8";
import { debugMode } from "./fn-1";
import { followHits } from "./fn-5";
import { followView } from "./fn-27";
import { inside } from "./fn-6";
import { landHits } from "./fn-4";
import { moveShots } from "./fn-25";
import { stepShocks } from "./shock";

export function stepHero(
  self: GameHost,
  dt: number,
  move: number,
  began: GameHost["move"],
  heldNow: number | null,
) {
  const H = self.heroPos,
    hero = self.hero!;
  // Weapon away: the first move of the fight (a swing, a shot, a skill, a dodge, a jump, the guard, a hit) has it back in hand.
  if (
    self.sheathed &&
    (self.guardT > 0 ||
      !!self.bow ||
      (hero.playing &&
        !(hero.playing === "skill" && hero.clipName === "IdleSheathe")))
  )
    self.sheathed = hero.sheathed = false;
  let speed = 0;
  if (heldNow !== null) {
    followView(self);
    self.strayed = true;
    const z = Math.cos(heldNow);
    speed =
      self.guardT > 0
        ? GUARD_PACE
        : self.bow
          ? BOW.walk
          : self.sheathed
            ? PACE.ahead // he turns and runs the way he goes
            : lerp(PACE.side, z > 0 ? PACE.ahead : PACE.back, Math.abs(z));
    self.yaw = dampAngle(self.yaw, self.camYaw, 16, dt);
    H.add(forward(self.yaw + heldNow, speed * dt));
  } else if (self.sniper)
    self.yaw = dampAngle(self.yaw, self.camYaw, 16, dt); // she turns on the spot with the view
  else if (!self.rooted) {
    const d = wrapAngle(self.camYaw - self.yaw);
    if (Math.abs(d) > LOOK.side)
      self.yaw = self.camYaw - Math.sign(d) * LOOK.side;
  }
  if (!self.rooted) self.anchor = self.yaw;
  H.addScaledVector(self.knock, dt);
  self.knock.multiplyScalar(Math.exp(-7 * dt));
  if (!self.airCast) {
    const air = self.rise?.passed(dt) ?? dt;
    self.vy -= 24 * air;
    H.y += self.vy * air;
    if (H.y <= 0) {
      if (self.vy < -7) self.fx.puff(H, 3, 0.8);
      H.y = 0;
      self.vy = 0;
      self.stepTop = 0;
    }
  }
  inside(self, H);
  if (heroAlive(self)) self.carried.move(dt, H, self.yaw);
  else self.carried.release();

  // Keep the close-up clear: shove the crowd back and hide whoever is still in the lens.
  for (const f of self.foes) {
    const dx = f.pos.x - H.x,
      dz = f.pos.z - H.z,
      d = Math.hypot(dx, dz) || 1,
      near = self.cut > 0 && d < 5.5 + f.radius;
    if (near) {
      f.pos.x += (dx / d) * 9 * dt;
      f.pos.z += (dz / d) * 9 * dt;
    }
    f.rig.root.visible = !near;
  }
  const foeDt = self.cut > 0 ? dt * 0.06 : dt;
  if (!self.quiet) {
    for (const f of self.foes) f.update(foeDt, self.game);
    stepShocks(self, foeDt);
  }
  collide(self);
  self.foes = self.foes.filter((f) => {
    if (f.gone) {
      f.rig.root.removeFromParent();
      f.rig.dispose();
    }
    return !f.gone;
  });
  moveShots(self, dt, move);
  self.fx.update(move);
  self.debugTools.xray.age(move);

  const was = hero.root.rotation.y,
    now = dampAngle(was, self.yaw, 24, dt);
  hero.root.position.copy(H);
  hero.root.rotation.y = now;
  const casting = self.rooted ? 1 : 0;
  hero.glow.uRim.value
    .set(self.def.tint[1])
    .multiplyScalar(0.28 + casting * 1.5);
  const steps = {
    x: Math.sin(heldNow ?? 0),
    z: Math.cos(heldNow ?? 0),
    turn: wrapAngle(now - was) / Math.max(dt, 1e-4),
    look: clamp(wrapAngle(self.camYaw - now), -LOOK.side, LOOK.side),
  };
  hero.arms = armsAt(self);
  stepSniperLook(self, dt);
  // a move begun in this step starts with its clock, on the next
  hero.update(dt, speed, H.y, steps, self.move === began ? dt : 0);
  self.ghosts.step(self, move);
  followHits(self);
  landHits(self);
  if (speed && Math.random() < dt * 7)
    self.fx.puff(H, 1, 0.5, 0xc8b898, 0.8, 0.3);

  if (
    !self.practice &&
    !debugMode(self) && // debug mode: monsters only when dropped from the panel
    !self.ended &&
    self.wave < WAVES.length - 1 &&
    !self.timers.length &&
    !self.waiting &&
    !self.foes.some((f) => f.alive)
  ) {
    self.waveDelay -= dt;
    if (self.waveDelay <= 0) nextWave(self);
  }
}
