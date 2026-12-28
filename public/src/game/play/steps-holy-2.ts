import * as THREE from "three";
import type { Step, Tint } from "../types";
import { sfx } from "../audio";
import { forward, rand } from "../util";
import type { GameHost } from "./host";
import { after, shake } from "./fn-3";
import { area } from "./fn-7";
import { chest, focusOn, run } from "./fn-5";
import { spot } from "./fn-6";
import { missile, shoot } from "./fn-10";
import { thunderShocked } from "./shock";

export function stepHoly2(self: GameHost, s: Step, t: Tint) {
  const { fx, heroPos: H } = self,
    hero = self.hero!,
    n = s.n ?? 1,
    r = s.r ?? 2,
    dur = s.dur ?? 1,
    launch = s.launch ?? 0,
    yaw = self.yaw;
  switch (s.kind) {
    case "meteor": {
      hero.play("raise", 0.75);
      const c = spot(self, 16),
        kind = s.missile ?? "rock",
        spread = 2 + n * 0.32;
      fx.decal("rune", c, spread + 1.2, t[1], 1.6, 1.2);
      for (let i = 0; i < n; i++)
        after(self, 0.18 + i * (0.9 / n), () => {
          const a = i * 2.4 + rand(0.5),
            d = i ? spread * Math.sqrt(i / n) : 0,
            p = new THREE.Vector3(
              c.x + Math.sin(a) * d,
              0,
              c.z + Math.cos(a) * d,
            ),
            slant = kind === "rock" ? 4 : 1.2,
            m = missile(
              self,
              kind,
              t,
              kind === "rock" ? r * 0.55 : kind === "arrow" ? 2.2 : 3,
            );
          const from = new THREE.Vector3(
            p.x - Math.sin(yaw) * slant,
            15,
            p.z - Math.cos(yaw) * slant,
          );
          shoot(self, {
            mesh: m,
            pos: from,
            vel: p
              .clone()
              .sub(from)
              .multiplyScalar(1 / 0.36),
            dmg: s.dmg,
            tint: t,
            burst: r,
            launch,
            life: 2,
            spin: kind === "rock" ? 8 : 0,
            floor: true,
            trail: 2,
          });
        });
      break;
    }
    case "nova":
      hero.play("burst", 0.5);
      fx.gather(chest(self), t, 26, 3);
      after(self, s.lag ?? 0.14, () => {
        fx.dome(chest(self), r, t, 0.55);
        fx.boom(H, r * 0.45, t);
        fx.spikes(H, r, 18, t);
        fx.spikes(H, r * 0.6, 10, t);
        fx.decal("rune", H, r, t[1], 1.4, 0.9);
        sfx.boom(1);
        focusOn(self, chest(self));
        self.post.kick(0.2, 0.1, t[1]);
        area(self, H, r, s.dmg, { launch, push: 6, tint: t, heavy: true });
      });
      break;
    case "sanctum": {
      // Aegis Brace: the hand meets the ground. The holy circle that opens there is its hit's floor area (MADE_HITS).
      const p = self.landing!.clone();
      if (self.go)
        self.go.each = (o) => fx.rise(o.pos.clone().setY(0), t, 1.6, 0.05, 9);
      fx.puff(p, 10, 1.4);
      fx.motes(p, t, 30, r, 3);
      sfx.boom(0.8);
      shake(self, 0.35);
      self.post.kick(0.15, 0.1, t[1]);
      focusOn(self, chest(self));
      break;
    }
    case "cross": {
      // Saint Cross: a great cross drops out of the sky onto the aimed spot all at once and the impact does the damage.
      const p = self.landing!.clone();
      fx.cross(p, yaw, t);
      after(self, 0.08, () => {
        // the ground bursts: slabs of rock thrown up round the blade, a white flash, blue-violet sparks off the gems
        const arcane: Tint = [0xf6f0ff, 0x8f74ff, 0x3424a8],
          up = p.clone().setY(1.2);
        fx.boom(p, r * 0.55, t);
        fx.decal("crack", p, r, t[1], 2.4);
        fx.spikes(p, r * 0.8, 12, t, true);
        fx.debris(p, 22, 13);
        fx.debris(p, 8, 7);
        fx.puff(p, 16, 2.4);
        fx.flash(up, [0xffffff, 0xfff6e0, t[1]], r * 0.9);
        fx.burst(up, r * 0.7, arcane, 0.35);
        fx.sparks(up, arcane, 26, 11, 0.9);
        fx.sparks(up, t, 18, 8, 1.2);
        fx.light(p, t[1], 80, 0.5);
        sfx.boom(1.4);
        shake(self, 0.6);
        self.post.kick(0.22, 0.12, t[1]);
        focusOn(self, p.clone().setY(1));
      });
      break;
    }
    case "fan": {
      // Lightning Blast: forks of lightning burst from his hand all at once and fan out ahead.
      const from = chest(self),
        len = s.r ?? 9,
        forks = 9;
      for (let i = 0; i < forks; i++) {
        const way = yaw + ((i / (forks - 1)) * 2 - 1) * (Math.PI / 3),
          end = forward(way, len).add(H).setY(0.5),
          start = forward(way, 0.6).add(from);
        fx.fork(start, end, t, 0.35);
        fx.fork(start, end, t, 0.22);
        fx.sparks(end, t, 8, 7, 0.8);
        fx.flash(end, t, 0.9);
      }
      fx.flash(forward(yaw, 0.8).add(from), t, 2.2);
      fx.light(forward(yaw, 2).add(from), t[1], 60, 0.4);
      sfx.zap(0.4);
      sfx.boom(1);
      shake(self, 0.4);
      self.post.kick(0.2, 0.1, t[1]);
      focusOn(self, chest(self));
      break;
    }
    case "explode": {
      // Lightning Explosion: a ball of lightning bursts off the raised shield.
      const c = forward(yaw, s.len ?? 2.5).add(H),
        mid = c.clone().setY(1.2);
      fx.burst(mid, r, t, 0.35);
      fx.dome(c, r, t, 0.45);
      fx.ring(c, r, t, 0.5);
      for (let i = 0; i < 10; i++) {
        const way = (i / 10) * Math.PI * 2 + rand(0.4),
          end = forward(way, r).add(c).setY(rand(0.2, 2.2));
        fx.fork(mid, end, t, rand(0.2, 0.4));
        fx.sparks(end, t, 6, 7, 0.8);
      }
      fx.bolt(c, 7, t, 0.5, 0.3);
      fx.flash(forward(yaw, 0.8).add(chest(self)), t, 1.6);
      fx.flash(mid, t, 3);
      fx.light(mid, t[1], 80, 0.5);
      sfx.zap(0.45);
      sfx.boom(1.2);
      shake(self, 0.55);
      self.post.kick(0.3, 0.15, t[1]);
      focusOn(self, mid);
      thunderShocked(self);
      break;
    }
    case "vortex": {
      hero.play("raise", 0.7);
      const c = spot(self, 15),
        up = new THREE.Vector3(c.x, 1.7, c.z);
      let g = 0;
      fx.vortex(c, r * 0.72, t, dur + 0.15);
      sfx.beam(dur);
      run(
        self,
        dur,
        (_k, dt) => {
          fx.gather(up, t, 3, r * 0.8);
          g += dt;
          for (const f of self.foes) {
            const d = Math.hypot(f.pos.x - c.x, f.pos.z - c.z);
            if (d < r) f.drag(c, 9, dt, d < 2.8 ? 1.5 : 0);
          }
          if (g > 0.16) {
            g = 0;
            area(self, c, r * 0.55, s.dmg, { tint: t, push: 0 });
          }
        },
        () => {
          fx.boom(up, r * 0.6, t);
          fx.bolt(c, 10, t, 1.5);
          fx.bolt(c, 10, t, 1.5, 0.3);
          fx.pillar(c, 1.6, 12, t, 0.6);
          fx.decal("crack", c, r * 0.6, t[1], 2.4);
          fx.debris(c, 12, 11);
          sfx.boom(1.5);
          focusOn(self, up);
          self.post.kick(0.36, 0.2, t[0]);
          shake(self, 0.6);
          area(self, c, r * 0.8, s.dmg * 6, {
            launch,
            push: 6,
            tint: t,
            heavy: true,
          });
        },
      );
      break;
    }
  }
}
