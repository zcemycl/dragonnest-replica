import type { Game } from "../game";
import { blowOf, stopsHim } from "../bodies";
import { sfx } from "../audio";
import { dampAngle, forward } from "../util";
import { Foe } from "./Foe";
import { FLOAT_DELAY, STATS } from "./helpers";
import { stepBody } from "./methods-3b";

export function update(self: Foe, real: number, g: Game) {
  self.hpShown -= real;
  self.spellT -= real;
  if (self.held) {
    self.keepIn();
    self.rig.update(real, 0, self.pos.y);
    self.sync();
    return;
  }
  const dt = real * self.pace;
  self.rig.glow.uFlash.value *= Math.exp(-14 * (real - dt)); // the flash of a hit goes out at its own pace
  self.t += dt;
  const S = STATS[self.kind],
    h = g.heroPos,
    dx = h.x - self.pos.x,
    dz = h.z - self.pos.z,
    dist = Math.hypot(dx, dz),
    face = Math.atan2(dx, dz);
  let speed = 0;
  self.was.copy(self.pos);
  const turn = (r: number) => {
    self.yaw = dampAngle(self.yaw, face, r, dt);
  };
  switch (self.state) {
    case "enter":
      if (self.pos.y <= 0 && self.t > 0.2) {
        self.go("move");
        self.rig.stop();
        if (self.kind !== "boss" && Math.random() < 0.35)
          sfx.foe(self.kind, "yell");
        g.fx.puff(self.pos, self.heavy ? 12 : 4, self.heavy ? 2.4 : 1.1);
        if (self.kind === "boss") {
          g.fx.boom(self.pos, 4, [0xffe0c0, 0xd08040, 0x603010]);
          g.fx.decal("crack", self.pos, 5, 0xff8040, 3);
          g.shake(0.9);
          sfx.boom(2, false);
          sfx.foe(self.kind, "yell");
          self.rig.play("roar", 1.4);
          self.rest = 1.6;
        }
      }
      break;
    case "move": {
      if (self.still) break;
      turn(7);
      self.rest -= dt;
      const near = self.kind === "thrower" ? dist < 6 : dist < S.range * 0.8;
      if (dist > S.range) speed = S.speed;
      else if (near && self.kind === "thrower") speed = -S.speed * 0.8;
      if (
        self.rest <= 0 &&
        g.heroAlive &&
        (self.kind === "boss" || (dist < S.range + 0.2 && g.mayAttack(self)))
      ) {
        self.begin(g, dist);
        break;
      }
      const circling =
        self.rest > 0 && dist < S.range + 2.5 && self.kind !== "boss";
      // Small foes never march straight in: they creep at an angle, sidestep, freeze and dart, so each one comes its own way.
      let heading = self.yaw;
      if (!self.heavy && !circling && speed >= 0) {
        const w = self.wander;
        if ((w.t -= dt) <= 0) self.pickWander(dist);
        if (speed > 0) {
          speed *= w.k;
          heading += w.a;
        } else if (w.mode === "side") {
          speed = S.speed * 0.45;
          heading += w.a;
        } // a thrower in range shuffles sideways now and then
      }
      const f = forward(heading, speed * dt);
      self.pos.add(f);
      if (circling) {
        self.pos.x += Math.cos(self.yaw) * self.strafe * 1.2 * dt;
        self.pos.z -= Math.sin(self.yaw) * self.strafe * 1.2 * dt;
        speed = Math.max(Math.abs(speed), 1.3);
        if (Math.random() < dt * 0.4) self.strafe *= -1;
      }
      break;
    }
    case "windup": {
      const dur =
        self.kind === "boss" ? 1.05 : self.kind === "brute" ? 0.95 : 0.6;
      if (self.t < dur * 0.4) turn(5);
      if (self.t >= dur) {
        self.go(self.move === "charge" ? "charge" : "strike");
        self.swung = false;
        self.rig.play(
          self.move === "charge"
            ? "charge"
            : self.kind === "thrower"
              ? "throw"
              : self.move === "rocks"
                ? "roar"
                : "smash",
          self.move === "charge" ? 0.8 : self.move === "rocks" ? 1.1 : 0.55,
        );
        if (self.move !== "rocks") sfx.swing(self.heavy, false);
      }
      break;
    }
    case "strike":
      if (
        !self.swung &&
        self.t >
          (self.kind === "thrower"
            ? (self.rig.spec.release?.at ?? 0.55) * 0.55
            : 0.1)
      ) {
        self.swung = true;
        self.strike(g);
      }
      if (self.t > (self.move === "rocks" ? 1.1 : self.heavy ? 0.9 : 0.6))
        self.rested();
      break;
    case "charge": {
      const f = forward(self.yaw, 21 * dt);
      self.pos.add(f);
      if (Math.random() < 0.6) g.fx.puff(self.pos, 2, 2);
      const blow = blowOf(self.kind, "charge", self.pos, self.yaw);
      if (!self.swung && blow && g.foeBlow(blow, 0.06)) {
        self.swung = true;
        g.hurtHero(
          S.dmg * self.power,
          self.pos,
          13,
          stopsHim(self.kind, "charge"),
        );
      }
      if (self.t > 0.8) {
        g.shake(0.4);
        self.rested();
      }
      break;
    }
    case "air":
    case "dead":
      if (self.pos.y <= 0 && self.vel.y <= 0 && !self.landed) {
        self.landed = true;
        g.fx.puff(self.pos, self.heavy ? 9 : 4, self.heavy ? 2 : 1);
        self.vel.multiplyScalar(0.3);
        if (self.alive) {
          self.go("down");
        }
        self.rig.play("down", 1, true);
      }
      if (
        !self.alive &&
        self.t > (self.kind === "boss" ? 2.4 : 1.15) &&
        !self.gone
      ) {
        self.gone = true;
        const c = self.center();
        g.fx.motes(
          c.setY(0.2),
          [0xffffff, 0xc09aff, 0x6030c0],
          self.heavy ? 44 : 14,
          self.radius * 1.6,
          3,
        );
        g.fx.puff(self.pos, self.heavy ? 9 : 3, 1.3, 0x6a5a80);
      }
      break;
    case "down":
      if (self.t > (self.heavy ? 0.9 : 0.75)) {
        self.go("rise");
        self.rig.play("rise", self.rig.spec.riseTime ?? 0.5);
      }
      break;
    case "rise":
      if (self.t > (self.rig.spec.riseTime ?? 0.5)) self.rested();
      break;
    case "stagger":
      if (self.rise.y && self.t > FLOAT_DELAY) self.fly(self.rise);
      else if (
        !self.debuffs.faint &&
        self.t > (self.weight === "big" ? 0.7 : 0.45)
      )
        self.rested(0.5);
      break;
  }
  stepBody(self, real, dt, speed);
}
